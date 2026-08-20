import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney } from "@/lib/money";

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const vendor = await prisma.vendor.findFirst({
    where: { id, companyId: ctx.company.id },
    include: { bills: { orderBy: { date: "desc" } } },
  });
  if (!vendor) notFound();

  return (
    <div>
      <PageHeader
        title={vendor.name}
        description={`${vendor.code} · ${vendor.email ?? "No email on file"} · Terms: ${vendor.paymentTermsDays} days`}
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bill</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendor.bills.map((bill) => (
                <TableRow key={bill.id}>
                  <TableCell>
                    <Link href={`/purchases/bills/${bill.id}`} className="font-medium text-action hover:underline">
                      {bill.number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{bill.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{bill.dueDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(bill.total, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(bill.amountPaid, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={bill.status} />
                  </TableCell>
                </TableRow>
              ))}
              {vendor.bills.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No bills yet.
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
