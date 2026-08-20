import { requireAuthContext } from "@/lib/context";
import { getTrialBalance } from "@/lib/reports";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter, TableEmpty } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

export default async function TrialBalancePage({
  searchParams,
}: {
  searchParams: Promise<{ asOf?: string }>;
}) {
  const { asOf } = await searchParams;
  const ctx = await requireAuthContext();
  const asOfDate = asOf ? new Date(asOf + "T00:00:00Z") : new Date();
  const { rows, totalDebit, totalCredit } = await getTrialBalance(ctx.company.id, asOfDate);

  return (
    <div>
      <PageHeader
        title="Trial Balance"
        description="Posted account balances as of a given date. Derived only from posted entries."
        actions={
          <form className="flex items-center gap-2">
            <Input type="date" name="asOf" defaultValue={asOfDate.toISOString().slice(0, 10)} className="w-40" />
            <Button type="submit" variant="secondary" size="sm">
              View
            </Button>
          </form>
        }
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Code</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Debit</TableHead>
                <TableHead className="text-right">Credit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.accountId}>
                  <TableCell className="font-mono text-xs">{r.code}</TableCell>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-muted-foreground">{r.type}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.debitCol.greaterThan(0) ? formatMoney(r.debitCol, ctx.company.baseCurrency, ctx.company.locale) : ""}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.creditCol.greaterThan(0) ? formatMoney(r.creditCol, ctx.company.baseCurrency, ctx.company.locale) : ""}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableEmpty colSpan={5} title="No posted activity yet" description="Posted journal lines will appear in the trial balance." />
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Total</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(totalDebit, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(totalCredit, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
      {!totalDebit.equals(totalCredit) && (
        <p className="mt-3 text-sm text-risk">Warning: trial balance does not balance. This should never happen.</p>
      )}
    </div>
  );
}
