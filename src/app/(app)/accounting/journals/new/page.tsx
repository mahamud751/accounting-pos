import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { AccessDenied } from "@/components/finance/access-denied";
import { JournalEditor } from "./journal-editor";

export default async function NewJournalPage() {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, "journal:create")) return <AccessDenied action="create journals" />;
  const [accounts, costCenters] = await Promise.all([
    prisma.account.findMany({
      where: { companyId: ctx.company.id, active: true },
      orderBy: { code: "asc" },
    }),
    prisma.costCenter.findMany({
      where: { companyId: ctx.company.id, active: true },
      orderBy: { code: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="New Journal" description="Balanced double-entry posting. Debits must equal credits." />
      <JournalEditor
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name, controlType: a.controlType }))}
        costCenters={costCenters.map((c) => ({ id: c.id, code: c.code, name: c.name }))}
        currency={ctx.company.baseCurrency}
        locale={ctx.company.locale}
      />
    </div>
  );
}
