import Link from "next/link";
import { FileMinus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { EditorDialog } from "@/components/finance/editor-dialog";
import { formatMoney } from "@/lib/money";
import { BillEditor } from "./new/bill-editor";

export default async function BillsPage() {
  const ctx = await requireAuthContext();
  const manage = can(ctx.role, "bill:manage");
  const [bills, vendors, accounts, taxCodes] = await Promise.all([
    prisma.purchaseBill.findMany({
      where: { companyId: ctx.company.id },
      include: { vendor: true },
      orderBy: { createdAt: "desc" },
      take: 150,
    }),
    manage
      ? prisma.vendor.findMany({ where: { companyId: ctx.company.id, active: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    manage
      ? prisma.account.findMany({
          where: { companyId: ctx.company.id, active: true, type: { in: ["EXPENSE", "ASSET"] } },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
    manage
      ? prisma.taxCode.findMany({
          where: { companyId: ctx.company.id, active: true, appliesTo: { in: ["PURCHASE", "BOTH"] } },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="Purchase Bills"
        description="Approve bills to post AP, expense and tax. Draft bills are not yet in the ledger."
        actions={
          manage ? (
            <EditorDialog
              triggerLabel="New bill"
              title="New purchase bill"
              description="Saved as a draft until approved."
              icon={<FileMinus className="h-5 w-5" />}
            >
              <BillEditor
                embedded
                vendors={vendors.map((v) => ({ id: v.id, code: v.code, name: v.name, termsDays: v.paymentTermsDays }))}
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
                <TableHead>Vendor</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bills.map((bill) => (
                <TableRow key={bill.id}>
                  <TableCell>
                    <Link href={`/purchases/bills/${bill.id}`} className="font-medium text-action hover:underline">
                      {bill.number}
                    </Link>
                  </TableCell>
                  <TableCell>{bill.vendor.name}</TableCell>
                  <TableCell className="text-muted-foreground">{bill.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{bill.dueDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(bill.total, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(Number(bill.total) - Number(bill.amountPaid), ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={bill.status} />
                  </TableCell>
                </TableRow>
              ))}
              {bills.length === 0 && (
                <TableEmpty colSpan={7} title="No bills yet" description="Create a draft bill to start recording purchases." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
