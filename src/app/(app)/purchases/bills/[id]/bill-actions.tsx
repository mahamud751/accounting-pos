"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { BillStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { approvePurchaseBillAction, voidPurchaseBillAction } from "@/lib/actions/ap-actions";

export function BillActions({ billId, status }: { billId: string; status: BillStatus }) {
  const [pending, startTransition] = useTransition();

  function run(promise: Promise<{ error?: string; success?: string }>) {
    startTransition(async () => {
      const result = await promise;
      if (result.error) toast.error(result.error);
      else if (result.success) toast.success(result.success);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {status === "DRAFT" && (
        <Button disabled={pending} onClick={() => run(approvePurchaseBillAction(billId))}>
          Approve &amp; post to ledger
        </Button>
      )}
      {(status === "DRAFT" || status === "APPROVED") && (
        <Button
          variant="outline"
          className="text-risk"
          disabled={pending}
          onClick={() => {
            if (confirm("Void this bill? This cannot be undone.")) run(voidPurchaseBillAction(billId));
          }}
        >
          Void bill
        </Button>
      )}
    </div>
  );
}
