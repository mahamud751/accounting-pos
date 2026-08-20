"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { updateCompanyAction, type ActionState } from "@/lib/actions/settings-actions";

const initial: ActionState = {};

export function CompanyForm({
  company,
  readOnly,
}: {
  company: { name: string; baseCurrency: string; locale: string; timezone: string };
  readOnly: boolean;
}) {
  const [state, formAction] = useActionState(updateCompanyAction, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Company name</Label>
        <Input id="name" name="name" defaultValue={company.name} disabled={readOnly} required />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="baseCurrency">Base currency</Label>
          <Input id="baseCurrency" name="baseCurrency" defaultValue={company.baseCurrency} disabled={readOnly} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="locale">Locale</Label>
          <Input id="locale" name="locale" defaultValue={company.locale} disabled={readOnly} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="timezone">Timezone</Label>
          <Input id="timezone" name="timezone" defaultValue={company.timezone} disabled={readOnly} required />
        </div>
      </div>
      {state.error && <p className="rounded-xl bg-risk-bg px-3 py-2.5 text-sm text-risk">{state.error}</p>}
      {state.success && <p className="rounded-xl bg-positive-bg px-3 py-2.5 text-sm text-positive">{state.success}</p>}
      {!readOnly && (
        <div>
          <SubmitButton>Save changes</SubmitButton>
        </div>
      )}
    </form>
  );
}
