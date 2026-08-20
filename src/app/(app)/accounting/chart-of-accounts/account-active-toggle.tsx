"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toggleAccountActiveAction } from "@/lib/actions/settings-actions";

export function AccountActiveToggle({ accountId, active }: { accountId: string; active: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => startTransition(() => toggleAccountActiveAction(accountId, !active))}
    >
      {active ? "Deactivate" : "Activate"}
    </Button>
  );
}
