import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { AccessDenied } from "@/components/finance/access-denied";
import { Decimal } from "@/lib/money";
import { PaymentEditor } from "./payment-editor";

export default async function NewPaymentPage() {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, "bill:manage")) return <AccessDenied action="record payments" />;
  const [vendors, financialAccounts, bills] = await Promise.all([
    prisma.vendor.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.financialAccount.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.purchaseBill.findMany({
      where: { companyId: ctx.company.id, status: { in: ["APPROVED", "PARTIALLY_PAID", "OVERDUE"] } },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="New Payment" description="Apply a vendor payment to one or more open bills." />
      <PaymentEditor
        vendors={vendors.map((v) => ({ id: v.id, code: v.code, name: v.name }))}
        financialAccounts={financialAccounts.map((a) => ({ id: a.id, name: a.name }))}
        bills={bills.map((b) => ({
          id: b.id,
          vendorId: b.vendorId,
          number: b.number,
          dueDate: b.dueDate.toISOString().slice(0, 10),
          outstanding: new Decimal(b.total).minus(b.amountPaid).toFixed(2),
        }))}
        currency={ctx.company.baseCurrency}
        locale={ctx.company.locale}
      />
    </div>
  );
}
