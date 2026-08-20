import { Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { EditorDialog } from "@/components/finance/editor-dialog";
import { Decimal, formatMoney } from "@/lib/money";
import { ReceiptEditor } from "./new/receipt-editor";

export default async function ReceiptsPage() {
  const ctx = await requireAuthContext();
  const manage = can(ctx.role, "invoice:manage");
  const [receipts, customers, financialAccounts, invoices] = await Promise.all([
    prisma.receipt.findMany({
      where: { companyId: ctx.company.id },
      include: { customer: true, financialAccount: true },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    manage
      ? prisma.customer.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.financialAccount.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.salesInvoice.findMany({
          where: { companyId: ctx.company.id, status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } },
          orderBy: { dueDate: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="Receipts"
        description="Customer payments applied against open invoices."
        actions={
          manage ? (
            <EditorDialog
              triggerLabel="New receipt"
              title="New receipt"
              description="Apply a customer payment to one or more open invoices."
              icon={<Receipt className="h-5 w-5" />}
            >
              <ReceiptEditor
                embedded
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
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Deposited to</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receipts.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.number}</TableCell>
                  <TableCell>{r.customer.name}</TableCell>
                  <TableCell className="text-muted-foreground">{r.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{r.financialAccount.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.amount, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              {receipts.length === 0 && (
                <TableEmpty colSpan={5} title="No receipts yet" description="Record a payment against an open invoice." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
