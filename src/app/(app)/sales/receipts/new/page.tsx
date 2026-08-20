import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { AccessDenied } from "@/components/finance/access-denied";
import { Decimal } from "@/lib/money";
import { ReceiptEditor } from "./receipt-editor";

export default async function NewReceiptPage() {
  const ctx = await requireAuthContext();
  if (!can(ctx.role, "invoice:manage")) return <AccessDenied action="record receipts" />;
  const [customers, financialAccounts, invoices] = await Promise.all([
    prisma.customer.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.financialAccount.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } }),
    prisma.salesInvoice.findMany({
      where: { companyId: ctx.company.id, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  return (
    <div>
      <PageHeader title="New Receipt" description="Apply a customer payment to one or more open invoices." />
      <ReceiptEditor
        customers={customers.map((c) => ({ id: c.id, code: c.code, name: c.name }))}
        financialAccounts={financialAccounts.map((a) => ({ id: a.id, name: a.name }))}
        invoices={invoices.map((i) => ({
          id: i.id,
          customerId: i.customerId,
          number: i.number,
          dueDate: i.dueDate.toISOString().slice(0, 10),
          outstanding: new Decimal(i.total).minus(i.amountPaid).toFixed(2),
        }))}
        currency={ctx.company.baseCurrency}
        locale={ctx.company.locale}
      />
    </div>
  );
}
