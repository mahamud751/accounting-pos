import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { AccessDenied } from "@/components/finance/access-denied";
import { InvoiceEditor } from "./invoice-editor";

export default async function NewInvoicePage() {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, "invoice:manage")) return <AccessDenied action="create invoices" />;
  const [customers, accounts, taxCodes] = await Promise.all([
    prisma.customer.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.account.findMany({
      where: { companyId: ctx.company.id, active: true, type: "REVENUE" },
      orderBy: { code: "asc" },
    }),
    prisma.taxCode.findMany({
      where: { companyId: ctx.company.id, active: true, appliesTo: { in: ["SALES", "BOTH"] } },
      orderBy: { code: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="New Sales Invoice" description="Saved as a draft until issued to the customer." />
      <InvoiceEditor
        customers={customers.map((c) => ({ id: c.id, code: c.code, name: c.name, termsDays: c.paymentTermsDays }))}
        accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))}
        taxCodes={taxCodes.map((t) => ({ id: t.id, code: t.code, ratePercent: t.ratePercent.toString() }))}
        currency={ctx.company.baseCurrency}
        locale={ctx.company.locale}
      />
    </div>
  );
}
