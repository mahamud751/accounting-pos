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
import { BillActions } from "./bill-actions";

export default async function BillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const bill = await prisma.purchaseBill.findFirst({
    where: { id, companyId: ctx.company.id },
    include: {
      vendor: true,
      lines: { include: { expenseAccount: true, taxCode: true }, orderBy: { lineNo: "asc" } },
      journal: true,
      paymentApplications: { include: { payment: true } },
    },
  });
  if (!bill) notFound();

  const canManage = can(ctx.role, "bill:manage");

  return (
    <div>
      <PageHeader
        title={bill.number}
        description={
          <>
            <Link href={`/purchases/vendors/${bill.vendorId}`} className="text-action hover:underline">
              {bill.vendor.name}
            </Link>
            {" · "}
            {bill.date.toISOString().slice(0, 10)} · Due {bill.dueDate.toISOString().slice(0, 10)}
            {bill.vendorRef && <> · Ref: {bill.vendorRef}</>}
          </>
        }
        actions={<StatusBadge status={bill.status} />}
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
                  {bill.lines.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>{l.description}</TableCell>
                      <TableCell className="text-muted-foreground">{l.expenseAccount.code}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.quantity.toString()}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(l.unitPrice, bill.currency, ctx.company.locale)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{l.taxCode?.code ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatMoney(l.amount, bill.currency, ctx.company.locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5}>Subtotal</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(bill.subtotal, bill.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5}>Tax</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(bill.taxTotal, bill.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} className="font-semibold">
                      Total
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatMoney(bill.total, bill.currency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          {bill.paymentApplications.length > 0 && (
            <Card className="mt-4">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payment</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Applied</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bill.paymentApplications.map((pa) => (
                      <TableRow key={pa.id}>
                        <TableCell>{pa.payment.number}</TableCell>
                        <TableCell className="text-muted-foreground">{pa.payment.date.toISOString().slice(0, 10)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMoney(pa.amount, bill.currency, ctx.company.locale)}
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
                <span className="tabular-nums">{formatMoney(bill.total, bill.currency, ctx.company.locale)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Paid</span>
                <span className="tabular-nums">{formatMoney(bill.amountPaid, bill.currency, ctx.company.locale)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Balance</span>
                <span className="tabular-nums">
                  {formatMoney(Number(bill.total) - Number(bill.amountPaid), bill.currency, ctx.company.locale)}
                </span>
              </div>
              {bill.journal && (
                <Link href={`/accounting/journals/${bill.journal.id}`} className="mt-2 text-xs text-action hover:underline">
                  View ledger journal {bill.journal.number} →
                </Link>
              )}
            </CardContent>
          </Card>
          {canManage && (bill.status === "DRAFT" || (bill.status === "APPROVED" && Number(bill.amountPaid) === 0)) && (
            <Card>
              <CardContent className="pt-5">
                <BillActions billId={bill.id} status={bill.status} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
