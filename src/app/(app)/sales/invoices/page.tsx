import Link from "next/link";
import { FileText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { EditorDialog } from "@/components/finance/editor-dialog";
import { formatMoney } from "@/lib/money";
import { InvoiceEditor } from "./new/invoice-editor";

export default async function InvoicesPage() {
  const ctx = await requireAuthContext();
  const manage = can(ctx.role, "invoice:manage");
  const [invoices, customers, accounts, taxCodes] = await Promise.all([
    prisma.salesInvoice.findMany({
      where: { companyId: ctx.company.id },
      include: { customer: true },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    manage
      ? prisma.customer.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.account.findMany({
          where: { companyId: ctx.company.id, active: true, type: "REVENUE" },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
    manage
      ? prisma.taxCode.findMany({
          where: { companyId: ctx.company.id, active: true, appliesTo: { in: ["SALES", "BOTH"] } },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="Sales Invoices"
        description="Issue invoices to post AR, revenue and tax. Draft invoices are not yet in the ledger."
        actions={
          manage ? (
            <EditorDialog
              triggerLabel="New invoice"
              title="New sales invoice"
              description="Saved as a draft until issued to the customer."
              icon={<FileText className="h-5 w-5" />}
            >
              <InvoiceEditor
                embedded
                customers={customers.map((c) => ({ id: c.id, code: c.code, name: c.name, termsDays: c.paymentTermsDays }))}
                accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name }))}
                taxCodes={taxCodes.map((t) => ({ id: t.id, code: t.code, ratePercent: t.ratePercent.toString() }))}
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
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <Link href={`/sales/invoices/${inv.id}`} className="font-medium text-action hover:underline">
                      {inv.number}
                    </Link>
                  </TableCell>
                  <TableCell>{inv.customer.name}</TableCell>
                  <TableCell className="text-muted-foreground">{inv.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{inv.dueDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(inv.total, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(Number(inv.total) - Number(inv.amountPaid), ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={inv.status} />
                  </TableCell>
                </TableRow>
              ))}
              {invoices.length === 0 && (
                <TableEmpty colSpan={7} title="No invoices yet" description="Create a draft invoice to start recording sales." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
