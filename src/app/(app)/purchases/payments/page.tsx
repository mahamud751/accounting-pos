import { Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { EditorDialog } from "@/components/finance/editor-dialog";
import { Decimal, formatMoney } from "@/lib/money";
import { PaymentEditor } from "./new/payment-editor";

export default async function PaymentsPage() {
  const ctx = await requireAuthContext();
  const manage = can(ctx.role, "bill:manage");
  const [payments, vendors, financialAccounts, bills] = await Promise.all([
    prisma.payment.findMany({
      where: { companyId: ctx.company.id },
      include: { vendor: true, financialAccount: true },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    manage
      ? prisma.vendor.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.financialAccount.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.purchaseBill.findMany({
          where: { companyId: ctx.company.id, status: { in: ["APPROVED", "PARTIALLY_PAID", "OVERDUE"] } },
          orderBy: { dueDate: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Vendor payments applied against open bills."
        actions={
          manage ? (
            <EditorDialog
              triggerLabel="New payment"
              title="New payment"
              description="Apply a vendor payment to one or more open bills."
              icon={<Wallet className="h-5 w-5" />}
            >
              <PaymentEditor
                embedded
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
            </EditorDialog>
          ) : undefined
        }
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Paid from</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.number}</TableCell>
                  <TableCell>{p.vendor.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{p.financialAccount.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(p.amount, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              {payments.length === 0 && (
                <TableEmpty colSpan={5} title="No payments yet" description="Record a payment against an open bill." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
