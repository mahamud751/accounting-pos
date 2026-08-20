import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { CompanyForm } from "./company-form";

export default async function CompanySettingsPage() {
  const ctx = await requireAuthContext();
  const manage = can(ctx.role, "settings:manage");

  return (
    <div>
      <PageHeader title="Company Settings" description="Base currency, locale and timezone for this company." />
      <Card className="max-w-xl">
        <CardContent className="pt-5">
          <CompanyForm company={ctx.company} readOnly={!manage} />
        </CardContent>
      </Card>
    </div>
  );
}
