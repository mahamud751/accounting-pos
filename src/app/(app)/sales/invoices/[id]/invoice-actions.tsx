"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import type { InvoiceStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { issueSalesInvoiceAction, voidSalesInvoiceAction } from "@/lib/actions/ar-actions";

export function InvoiceActions({ invoiceId, status }: { invoiceId: string; status: InvoiceStatus }) {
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
        <Button disabled={pending} onClick={() => run(issueSalesInvoiceAction(invoiceId))}>
          Issue &amp; post to ledger
        </Button>
      )}
      {(status === "DRAFT" || status === "ISSUED") && (
        <Button
          variant="outline"
          className="text-risk"
          disabled={pending}
          onClick={() => {
            if (confirm("Void this invoice? This cannot be undone.")) run(voidSalesInvoiceAction(invoiceId));
          }}
        >
          Void invoice
        </Button>
      )}
    </div>
  );
}
