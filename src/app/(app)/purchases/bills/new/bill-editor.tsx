"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EditorShell } from "@/components/finance/editor-shell";
import { createPurchaseBillAction } from "@/lib/actions/ap-actions";
import { formatMoney } from "@/lib/money";

type Vendor = { id: string; code: string; name: string; termsDays: number };
type Account = { id: string; code: string; name: string };
type TaxCode = { id: string; code: string; ratePercent: string };

type Line = {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxCodeId: string;
  expenseAccountId: string;
};

function emptyLine(): Line {
  return { key: crypto.randomUUID(), description: "", quantity: "1", unitPrice: "", taxCodeId: "", expenseAccountId: "" };
}

function addDays(dateStr: string, days: number) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function BillEditor({
  vendors,
  accounts,
  taxCodes,
  currency,
  locale,
  embedded,
}: {
  vendors: Vendor[];
  accounts: Account[];
  taxCodes: TaxCode[];
  currency: string;
  locale: string;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [vendorId, setVendorId] = useState("");
  const [vendorRef, setVendorRef] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [memo, setMemo] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [pending, startTransition] = useTransition();
  const taxMap = useMemo(() => new Map(taxCodes.map((t) => [t.id, t])), [taxCodes]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const amount = (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
      subtotal += amount;
      const t = taxMap.get(l.taxCodeId);
      if (t) tax += (amount * Number(t.ratePercent)) / 100;
    }
    return { subtotal, tax, total: subtotal + tax };
  }, [lines, taxMap]);

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function submit() {
    if (!vendorId) {
      toast.error("Select a vendor.");
      return;
    }
    startTransition(async () => {
      const result = await createPurchaseBillAction({
        vendorId,
        vendorRef,
        date,
        dueDate,
        memo,
        lines: lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          taxCodeId: l.taxCodeId || undefined,
          expenseAccountId: l.expenseAccountId,
        })),
      });
      if (result.error) toast.error(result.error);
      else if (result.billId) {
        toast.success(result.success);
        router.push(`/purchases/bills/${result.billId}`);
      }
    });
  }

  return (
    <EditorShell
      embedded={embedded}
      footer={
        <Button onClick={submit} disabled={pending || totals.total <= 0}>
          {pending ? "Saving…" : "Save draft"}
        </Button>
      }
    >
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label>Vendor</Label>
            <Select
              value={vendorId}
              onChange={(e) => {
                const v = vendors.find((x) => x.id === e.target.value);
                setVendorId(e.target.value);
                if (v) setDueDate(addDays(date, v.termsDays));
              }}
            >
              <option value="">Select vendor…</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} · {v.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Vendor invoice #</Label>
            <Input value={vendorRef} onChange={(e) => setVendorRef(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Bill date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Due date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>
        <div className="mb-5 flex flex-col gap-1.5">
          <Label>Memo</Label>
          <Textarea value={memo} onChange={(e) => setMemo(e.target.value)} rows={1} />
        </div>

        <div className="table-scroll">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-2 py-2">Description</th>
                <th className="w-48 px-2 py-2">Expense / asset account</th>
                <th className="w-20 px-2 py-2 text-right">Qty</th>
                <th className="w-28 px-2 py-2 text-right">Unit price</th>
                <th className="w-32 px-2 py-2">Tax</th>
                <th className="w-28 px-2 py-2 text-right">Amount</th>
                <th className="w-10 px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const amount = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                return (
                  <tr key={line.key} className="border-b border-border">
                    <td className="px-2 py-1.5">
                      <Input
                        value={line.description}
                        onChange={(e) => updateLine(line.key, { description: e.target.value })}
                        placeholder="Item / service"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <Select
                        value={line.expenseAccountId}
                        onChange={(e) => updateLine(line.key, { expenseAccountId: e.target.value })}
                      >
                        <option value="">Select…</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} · {a.name}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="text-right tabular-nums"
                        value={line.quantity}
                        onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="text-right tabular-nums"
                        value={line.unitPrice}
                        onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <Select value={line.taxCodeId} onChange={(e) => updateLine(line.key, { taxCodeId: e.target.value })}>
                        <option value="">No tax</option>
                        {taxCodes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.code} ({t.ratePercent}%)
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{formatMoney(amount, currency, locale)}</td>
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.key !== line.key) : prev))}
                        className="text-muted-foreground hover:text-risk"
                        aria-label="Remove line"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={() => setLines((prev) => [...prev, emptyLine()])}
          className="mt-2 flex items-center gap-1.5 text-sm text-action hover:underline"
        >
          <Plus className="h-3.5 w-3.5" /> Add line
        </button>

        <div className="mt-6 flex justify-end">
          <div className="w-72 space-y-2 rounded-xl bg-surface-muted px-4 py-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatMoney(totals.subtotal, currency, locale)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span className="tabular-nums">{formatMoney(totals.tax, currency, locale)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(totals.total, currency, locale)}</span>
            </div>
          </div>
        </div>
    </EditorShell>
  );
}
