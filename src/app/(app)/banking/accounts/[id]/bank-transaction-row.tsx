"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { matchBankTransactionAction, unmatchBankTransactionAction } from "@/lib/actions/banking-actions";
import { formatMoney } from "@/lib/money";

type Candidate = { id: string; label: string };
type Transaction = { id: string; date: string; description: string; amount: string; status: string };

export function BankTransactionRow({
  transaction,
  candidates,
  editable,
  currency,
  locale,
}: {
  transaction: Transaction;
  candidates: Candidate[];
  editable: boolean;
  currency: string;
  locale: string;
}) {
  const [selected, setSelected] = useState("");
  const [pending, startTransition] = useTransition();

  function run(promise: Promise<{ error?: string; success?: string }>) {
    startTransition(async () => {
      const result = await promise;
      if (result.error) toast.error(result.error);
      else if (result.success) toast.success(result.success);
    });
  }

  return (
    <TableRow>
      <TableCell className="text-muted-foreground">{transaction.date}</TableCell>
      <TableCell>{transaction.description}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(transaction.amount, currency, locale)}</TableCell>
      <TableCell>
        <StatusBadge status={transaction.status} />
      </TableCell>
      {editable && (
        <TableCell className="text-right">
          {transaction.status === "UNMATCHED" && (
            <div className="flex items-center justify-end gap-2">
              <Select value={selected} onChange={(e) => setSelected(e.target.value)} className="h-8 w-56 text-xs">
                <option value="">Match to journal line…</option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                disabled={pending || !selected}
                onClick={() => run(matchBankTransactionAction(transaction.id, selected))}
              >
                Match
              </Button>
            </div>
          )}
          {transaction.status === "MATCHED" && (
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(unmatchBankTransactionAction(transaction.id))}>
              Unmatch
            </Button>
          )}
        </TableCell>
      )}
    </TableRow>
  );
}
