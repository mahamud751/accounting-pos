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
import { createManualJournalAction } from "@/lib/actions/journal-actions";
import { formatNumber } from "@/lib/money";

type Account = { id: string; code: string; name: string; controlType: string | null };
type CostCenter = { id: string; code: string; name: string };

type Line = {
  key: string;
  accountId: string;
  debit: string;
  credit: string;
  description: string;
  costCenterId: string;
};

function emptyLine(): Line {
  return { key: crypto.randomUUID(), accountId: "", debit: "", credit: "", description: "", costCenterId: "" };
}

export function JournalEditor({
  accounts,
  costCenters,
  currency,
  locale,
  embedded,
}: {
  accounts: Account[];
  costCenters: CostCenter[];
  currency: string;
  locale: string;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [memo, setMemo] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine(), emptyLine()]);
  const [pending, startTransition] = useTransition();

  const totals = useMemo(() => {
    const debit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const credit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
    return { debit, credit, balanced: Math.abs(debit - credit) < 0.005 && debit > 0 };
  }, [lines]);

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function addLine() {
    setLines((prev) => [...prev, emptyLine()]);
  }

  function removeLine(key: string) {
    setLines((prev) => (prev.length > 2 ? prev.filter((l) => l.key !== key) : prev));
  }

  function submit() {
    const controlAccountUsed = lines.find((l) => {
      const acct = accounts.find((a) => a.id === l.accountId);
      return acct?.controlType && (Number(l.debit) > 0 || Number(l.credit) > 0);
    });
    if (controlAccountUsed) {
      toast.error(
        "Control accounts (AR/AP/Bank) cannot be posted to directly from a manual journal. Use the relevant subledger instead."
      );
      return;
    }
    startTransition(async () => {
      const result = await createManualJournalAction({
        date,
        memo,
        lines: lines.map((l) => ({
          accountId: l.accountId,
          debit: l.debit || "0",
          credit: l.credit || "0",
          description: l.description,
          costCenterId: l.costCenterId,
        })),
      });
      if (result.error) {
        toast.error(result.error);
      } else if (result.success) {
        toast.success("Journal submitted for approval.");
        router.push(`/accounting/journals/${result.success}`);
      }
    });
  }

  return (
    <EditorShell
      embedded={embedded}
      footerClassName="justify-between"
      footer={
        <>
          <span className="text-xs text-muted-foreground">
            Currency: {currency} · Submitting requires approval from a different user before posting.
          </span>
          <Button onClick={submit} disabled={!totals.balanced || pending}>
            {pending ? "Submitting…" : "Submit for approval"}
          </Button>
        </>
      }
    >
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <Label htmlFor="memo">Memo</Label>
            <Textarea id="memo" value={memo} onChange={(e) => setMemo(e.target.value)} rows={1} />
          </div>
        </div>

        <div className="table-scroll">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="w-64 px-2 py-2">Account</th>
                <th className="px-2 py-2">Description</th>
                <th className="w-40 px-2 py-2">Cost center</th>
                <th className="w-32 px-2 py-2 text-right">Debit</th>
                <th className="w-32 px-2 py-2 text-right">Credit</th>
                <th className="w-10 px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.key} className="border-b border-border">
                  <td className="px-2 py-1.5">
                    <Select
                      value={line.accountId}
                      onChange={(e) => updateLine(line.key, { accountId: e.target.value })}
                    >
                      <option value="">Select account…</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} · {a.name}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      value={line.description}
                      onChange={(e) => updateLine(line.key, { description: e.target.value })}
                      placeholder="Line memo"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <Select
                      value={line.costCenterId}
                      onChange={(e) => updateLine(line.key, { costCenterId: e.target.value })}
                    >
                      <option value="">—</option>
                      {costCenters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="text-right tabular-nums"
                      value={line.debit}
                      onChange={(e) => updateLine(line.key, { debit: e.target.value, credit: "" })}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="text-right tabular-nums"
                      value={line.credit}
                      onChange={(e) => updateLine(line.key, { credit: e.target.value, debit: "" })}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      className="text-muted-foreground hover:text-risk"
                      aria-label="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <td colSpan={3} className="px-2 py-2">
                  <button
                    type="button"
                    onClick={addLine}
                    className="flex items-center gap-1.5 text-sm text-action hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add line
                  </button>
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{formatNumber(totals.debit, locale)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{formatNumber(totals.credit, locale)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {!totals.balanced && (
          <p className="mt-3 text-sm text-warning">
            Debits and credits must be equal and greater than zero before this journal can be submitted.
          </p>
        )}
    </EditorShell>
  );
}
