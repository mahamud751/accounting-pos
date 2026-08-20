import { requireAuthContext } from "@/lib/context";
import { getBalanceSheet } from "@/lib/reports";
import { currentFiscalYearStart } from "@/lib/fiscal";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

export default async function BalanceSheetPage({
  searchParams,
}: {
  searchParams: Promise<{ asOf?: string }>;
}) {
  const { asOf } = await searchParams;
  const ctx = await requireAuthContext();
  const asOfDate = asOf ? new Date(asOf + "T00:00:00Z") : new Date();
  const fiscalYearStart = currentFiscalYearStart(asOfDate, ctx.company.fiscalYearStartMonth);

  const { assets, liabilities, equity, totalAssets, totalLiabilities, totalEquity, currentYearEarnings, balanced } =
    await getBalanceSheet(ctx.company.id, asOfDate, fiscalYearStart);

  return (
    <div>
      <PageHeader
        title="Balance Sheet"
        description="Assets, liabilities and equity as of a given date."
        actions={
          <form className="flex items-center gap-2">
            <Input type="date" name="asOf" defaultValue={asOfDate.toISOString().slice(0, 10)} className="w-40" />
            <Button type="submit" variant="secondary" size="sm">
              View
            </Button>
          </form>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assets</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assets.map((a) => (
                  <TableRow key={a.accountId}>
                    <TableCell>{a.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(a.displayBalance, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total assets</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatMoney(totalAssets, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Liabilities &amp; Equity</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-surface-muted/70 hover:bg-surface-muted/70">
                  <TableCell colSpan={2} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Liabilities
                  </TableCell>
                </TableRow>
                {liabilities.map((l) => (
                  <TableRow key={l.accountId}>
                    <TableCell className="pl-6">{l.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(l.displayBalance, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-medium">
                  <TableCell>Total liabilities</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(totalLiabilities, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>

                <TableRow className="bg-surface-muted/70 hover:bg-surface-muted/70">
                  <TableCell colSpan={2} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Equity
                  </TableCell>
                </TableRow>
                {equity.map((e) => (
                  <TableRow key={e.accountId}>
                    <TableCell className="pl-6">{e.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(e.displayBalance, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell className="pl-6 text-muted-foreground">Current-year earnings (unposted to retained earnings)</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {formatMoney(currentYearEarnings, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
                <TableRow className="font-medium">
                  <TableCell>Total equity</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(totalEquity, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Total liabilities &amp; equity</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatMoney(totalLiabilities.plus(totalEquity), ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </CardContent>
        </Card>
      </div>
      {!balanced && (
        <p className="mt-3 text-sm text-risk">Warning: assets do not equal liabilities + equity. This should never happen.</p>
      )}
    </div>
  );
}
