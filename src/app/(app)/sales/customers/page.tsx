import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCustomerAction } from "@/lib/actions/ar-actions";
import { Decimal, formatMoney } from "@/lib/money";

export default async function CustomersPage() {
  const ctx = await requireAuthContext();
  const customers = await prisma.customer.findMany({
    where: { companyId: ctx.company.id },
    include: { invoices: true },
    orderBy: { name: "asc" },
  });
  const manage = can(ctx.role, "invoice:manage");

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Customer master records for accounts receivable."
        actions={
          manage ? (
            <FormDialog triggerLabel="New customer" title="New customer" description="Add a customer master record for invoices and receipts." icon={<Users className="h-5 w-5" />} action={createCustomerAction}>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="code">Code</Label>
                  <Input id="code" name="code" placeholder="CUST-001" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="paymentTermsDays">Payment terms (days)</Label>
                  <Input id="paymentTermsDays" name="paymentTermsDays" type="number" defaultValue={30} required />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" name="phone" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="billingAddress">Billing address</Label>
                <Input id="billingAddress" name="billingAddress" />
              </div>
            </FormDialog>
          ) : undefined
        }
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => {
                const outstanding = c.invoices
                  .filter((i) => i.status !== "VOID" && i.status !== "DRAFT")
                  .reduce((sum, i) => sum.plus(new Decimal(i.total).minus(i.amountPaid)), new Decimal(0));
                return (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.code}</TableCell>
                    <TableCell>
                      <Link href={`/sales/customers/${c.id}`} className="font-medium text-action hover:underline">
                        {c.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{c.email ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(outstanding, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                );
              })}
              {customers.length === 0 && (
                <TableEmpty colSpan={4} title="No customers yet" description="Add a customer to start issuing invoices." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
