"use client";

import { useTransition } from "react";
import type { PeriodStatus } from "@prisma/client";
import { Select } from "@/components/ui/select";
import { updatePeriodStatusAction } from "@/lib/actions/settings-actions";

export function PeriodStatusSelect({ periodId, status }: { periodId: string; status: PeriodStatus }) {
  const [pending, startTransition] = useTransition();

  return (
    <Select
      defaultValue={status}
      disabled={pending}
      className="h-8 w-40 text-xs"
      onChange={(e) => {
        const formData = new FormData();
        formData.set("periodId", periodId);
        formData.set("status", e.target.value);
        startTransition(() => updatePeriodStatusAction(formData));
      }}
    >
      <option value="OPEN">Open</option>
      <option value="SOFT_CLOSED">Soft-closed</option>
      <option value="HARD_CLOSED">Hard-closed</option>
    </Select>
  );
}
