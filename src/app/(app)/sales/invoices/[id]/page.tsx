import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney } from "@/lib/money";
import { InvoiceActions } from "./invoice-actions";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const invoice = await prisma.salesInvoice.findFirst({
    where: { id, companyId: ctx.company.id },
    include: {
      customer: true,
      lines: { include: { revenueAccount: true, taxCode: true }, orderBy: { lineNo: "asc" } },
      journal: true,
      receiptApplications: { include: { receipt: true } },
    },
  });
  if (!invoice) notFound();

  const canManage = can(ctx.role, "invoice:manage");

  return (
    <div>
      <PageHeader
        title={invoice.number}
        description={
          <>
            <Link href={`/sales/customers/${invoice.customerId}`} className="text-action hover:underline">
              {invoice.customer.name}
            </Link>
            {" · "}
            {invoice.date.toISOString().slice(0, 10)} · Due {invoice.dueDate.toISOString().slice(0, 10)}
          </>
        }
        actions={<StatusBadge status={invoice.status} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    <TableHead>Tax</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.lines.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>{l.description}</TableCell>
                      <TableCell className="text-muted-foreground">{l.revenueAccount.code}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.quantity.toString()}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(l.unitPrice, invoice.currency, ctx.company.locale)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{l.taxCode?.code ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(l.amount, invoice.currency, ctx.company.locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5}>Subtotal</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(invoice.subtotal, invoice.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5}>Tax</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(invoice.taxTotal, invoice.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} className="font-semibold">
                      Total
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatMoney(invoice.total, invoice.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          {invoice.receiptApplications.length > 0 && (
            <Card className="mt-4">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Applied</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.receiptApplications.map((ra) => (
                      <TableRow key={ra.id}>
                        <TableCell>{ra.receipt.number}</TableCell>
                        <TableCell className="text-muted-foreground">{ra.receipt.date.toISOString().slice(0, 10)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(ra.amount, invoice.currency, ctx.company.locale)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-2 pt-5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total</span>
                <span className="tabular-nums">{formatMoney(invoice.total, invoice.currency, ctx.company.locale)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Paid</span>
                <span className="tabular-nums">{formatMoney(invoice.amountPaid, invoice.currency, ctx.company.locale)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Balance</span>
                <span className="tabular-nums">
                  {formatMoney(Number(invoice.total) - Number(invoice.amountPaid), invoice.currency, ctx.company.locale)}
                </span>
              </div>
              {invoice.journal && (
                <Link
                  href={`/accounting/journals/${invoice.journal.id}`}
                  className="mt-2 text-xs text-action hover:underline"
                >
                  View ledger journal {invoice.journal.number} →
                </Link>
              )}
            </CardContent>
          </Card>
          {canManage && (invoice.status === "DRAFT" || (invoice.status === "ISSUED" && Number(invoice.amountPaid) === 0)) && (
            <Card>
              <CardContent className="pt-5">
                <InvoiceActions invoiceId={invoice.id} status={invoice.status} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
