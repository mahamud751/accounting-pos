import Link from "next/link";
import { requireAuthContext } from "@/lib/context";
import { getAccountActivity } from "@/lib/reports";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { formatMoney } from "@/lib/money";

export default async function GeneralLedgerPage() {
  const ctx = await requireAuthContext();
  const rows = await getAccountActivity(ctx.company.id, { to: new Date() });
  const active = rows.filter((r) => !r.debit.equals(0) || !r.credit.equals(0));

  return (
    <div>
      <PageHeader
        title="General Ledger"
        description="Life-to-date posted activity per account. Select an account to view its journal lines."
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Code</TableHead>
                <TableHead>Account</TableHead>
                <TableHead className="text-right">Total debit</TableHead>
                <TableHead className="text-right">Total credit</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {active.map((r) => (
                <TableRow key={r.accountId}>
                  <TableCell className="font-mono text-xs">{r.code}</TableCell>
                  <TableCell>
                    <Link href={`/accounting/ledger/${r.accountId}`} className="font-medium text-action hover:underline">
                      {r.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatMoney(r.debit, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatMoney(r.credit, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(r.balance, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              {active.length === 0 && (
                <TableEmpty colSpan={5} title="No posted activity yet" description="Balances appear here after journals are posted." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
