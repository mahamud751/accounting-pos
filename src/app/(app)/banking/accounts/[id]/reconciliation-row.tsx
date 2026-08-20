"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { completeReconciliationAction } from "@/lib/actions/banking-actions";
import { formatMoney, Decimal } from "@/lib/money";

type Reconciliation = {
  id: string;
  periodEnd: string;
  statementBalance: string;
  bookBalance: string;
  status: "IN_PROGRESS" | "COMPLETED";
};

export function ReconciliationRow({
  reconciliation,
  editable,
  currency,
  locale,
}: {
  reconciliation: Reconciliation;
  editable: boolean;
  currency: string;
  locale: string;
}) {
  const [pending, startTransition] = useTransition();
  const diff = new Decimal(reconciliation.statementBalance).minus(reconciliation.bookBalance);

  return (
    <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{reconciliation.periodEnd}</span>
        <StatusBadge status={reconciliation.status} />
      </div>
      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <span>Statement balance</span>
          <span className="tabular-nums">{formatMoney(reconciliation.statementBalance, currency, locale)}</span>
        </div>
        <div className="flex justify-between">
          <span>Book balance</span>
          <span className="tabular-nums">{formatMoney(reconciliation.bookBalance, currency, locale)}</span>
        </div>
        <div className="flex justify-between font-medium text-foreground">
          <span>Difference</span>
          <span className="tabular-nums">{formatMoney(diff, currency, locale)}</span>
        </div>
      </div>
      {editable && reconciliation.status === "IN_PROGRESS" && (
        <Button
          size="sm"
          className="mt-3 w-full"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await completeReconciliationAction(reconciliation.id);
              if (result.error) toast.error(result.error);
              else if (result.success) toast.success(result.success);
            })
          }
        >
          Complete reconciliation
        </Button>
      )}
    </div>
  );
}
