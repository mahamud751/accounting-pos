"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EditorShell } from "@/components/finance/editor-shell";
import { createReceiptAction } from "@/lib/actions/ar-actions";
import { formatMoney } from "@/lib/money";

type Customer = { id: string; code: string; name: string };
type FinancialAccount = { id: string; name: string };
type Invoice = { id: string; customerId: string; number: string; dueDate: string; outstanding: string };

export function ReceiptEditor({
  customers,
  financialAccounts,
  invoices,
  currency,
  locale,
  embedded,
}: {
  customers: Customer[];
  financialAccounts: FinancialAccount[];
  invoices: Invoice[];
  currency: string;
  locale: string;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [financialAccountId, setFinancialAccountId] = useState(financialAccounts[0]?.id ?? "");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const customerInvoices = useMemo(
    () => invoices.filter((i) => i.customerId === customerId),
    [invoices, customerId]
  );
  const totalApplied = Object.values(applied).reduce((sum, v) => sum + (Number(v) || 0), 0);

  function submit() {
    const applications = Object.entries(applied)
      .filter(([, amt]) => Number(amt) > 0)
      .map(([invoiceId, amount]) => ({ invoiceId, amount }));
    if (!customerId || applications.length === 0) {
      toast.error("Select a customer and apply the receipt to at least one invoice.");
      return;
    }
    startTransition(async () => {
      const result = await createReceiptAction({ customerId, financialAccountId, date, method, applications });
      if (result.error) toast.error(result.error);
      else {
        toast.success(result.success);
        router.push("/sales/receipts");
      }
    });
  }

  return (
    <EditorShell
      embedded={embedded}
      footer={
        <Button onClick={submit} disabled={pending || totalApplied <= 0}>
          {pending ? "Saving…" : "Record receipt"}
        </Button>
      }
    >
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label>Customer</Label>
            <Select
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setApplied({});
              }}
            >
              <option value="">Select…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Deposit to</Label>
            <Select value={financialAccountId} onChange={(e) => setFinancialAccountId(e.target.value)}>
              {financialAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Method</Label>
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="MOBILE_MONEY">Mobile money</option>
              <option value="CHEQUE">Cheque</option>
            </Select>
          </div>
        </div>

        {customerId && (
          <div className="table-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-2 py-2">Invoice</th>
                  <th className="px-2 py-2">Due date</th>
                  <th className="px-2 py-2 text-right">Outstanding</th>
                  <th className="w-40 px-2 py-2 text-right">Apply amount</th>
                </tr>
              </thead>
              <tbody>
                {customerInvoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border">
                    <td className="px-2 py-1.5 font-medium">{inv.number}</td>
                    <td className="px-2 py-1.5 text-muted-foreground">{inv.dueDate}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">
                      {formatMoney(inv.outstanding, currency, locale)}
                    </td>
                    <td className="px-2 py-1.5">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="text-right tabular-nums"
                        value={applied[inv.id] ?? ""}
                        onChange={(e) => setApplied((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                      />
                    </td>
                  </tr>
                ))}
                {customerInvoices.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-2 py-6 text-center text-muted-foreground">
                      No open invoices for this customer.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex justify-end text-sm font-medium">
          Total applied: {formatMoney(totalApplied, currency, locale)}
        </div>
    </EditorShell>
  );
}
