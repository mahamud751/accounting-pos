import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Truck } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createVendorAction } from "@/lib/actions/ap-actions";
import { Decimal, formatMoney } from "@/lib/money";

export default async function VendorsPage() {
  const ctx = await requireAuthContext();
  const vendors = await prisma.vendor.findMany({
    where: { companyId: ctx.company.id },
    include: { bills: true },
    orderBy: { name: "asc" },
  });
  const manage = can(ctx.role, "bill:manage");

  return (
    <div>
      <PageHeader
        title="Vendors"
        description="Vendor master records for accounts payable."
        actions={
          manage ? (
            <FormDialog triggerLabel="New vendor" title="New vendor" description="Add a vendor master record for bills and payments." icon={<Truck className="h-5 w-5" />} action={createVendorAction}>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="code">Code</Label>
                  <Input id="code" name="code" placeholder="VEND-001" required />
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
                <Label htmlFor="address">Address</Label>
                <Input id="address" name="address" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="bankDetails">Bank details</Label>
                <Input id="bankDetails" name="bankDetails" placeholder="Bank name, account number" />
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
              {vendors.map((v) => {
                const outstanding = v.bills
                  .filter((b) => b.status !== "VOID" && b.status !== "DRAFT")
                  .reduce((sum, b) => sum.plus(new Decimal(b.total).minus(b.amountPaid)), new Decimal(0));
                return (
                  <TableRow key={v.id}>
                    <TableCell className="font-mono text-xs">{v.code}</TableCell>
                    <TableCell>
                      <Link href={`/purchases/vendors/${v.id}`} className="font-medium text-action hover:underline">
                        {v.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{v.email ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(outstanding, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                );
              })}
              {vendors.length === 0 && (
                <TableEmpty colSpan={4} title="No vendors yet" description="Add a vendor to start recording bills." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
