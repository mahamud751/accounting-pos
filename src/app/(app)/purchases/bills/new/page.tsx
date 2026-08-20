import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { AccessDenied } from "@/components/finance/access-denied";
import { BillEditor } from "./bill-editor";

export default async function NewBillPage() {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, "bill:manage")) return <AccessDenied action="create bills" />;
  const [vendors, accounts, taxCodes] = await Promise.all([
    prisma.vendor.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.account.findMany({
      where: { companyId: ctx.company.id, active: true, type: { in: ["EXPENSE", "ASSET"] } },
      orderBy: { code: "asc" },
    }),
    prisma.taxCode.findMany({
      where: { companyId: ctx.company.id, active: true, appliesTo: { in: ["PURCHASE", "BOTH"] } },
      orderBy: { code: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="New Purchase Bill" description="Saved as a draft until approved." />
      <BillEditor
        vendors={vendors.map((v) => ({ id: v.id, code: v.code, name: v.name, termsDays: v.paymentTermsDays }))}
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))}
        taxCodes={taxCodes.map((t) => ({ id: t.id, code: t.code, ratePercent: t.ratePercent.toString() }))}
        currency={ctx.company.baseCurrency}
        locale={ctx.company.locale}
      />
    </div>
  );
}
