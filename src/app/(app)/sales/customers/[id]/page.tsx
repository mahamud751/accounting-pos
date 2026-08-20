import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney } from "@/lib/money";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const customer = await prisma.customer.findFirst({
    where: { id, companyId: ctx.company.id },
    include: { invoices: { orderBy: { date: "desc" } } },
  });
  if (!customer) notFound();

  return (
    <div>
      <PageHeader
        title={customer.name}
        description={`${customer.code} · ${customer.email ?? "No email on file"} · Terms: ${customer.paymentTermsDays} days`}
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <Link href={`/sales/invoices/${inv.id}`} className="font-medium text-action hover:underline">
                      {inv.number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{inv.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{inv.dueDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(inv.total, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(inv.amountPaid, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={inv.status} />
                  </TableCell>
                </TableRow>
              ))}
              {customer.invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No invoices yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
