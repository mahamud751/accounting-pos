import { requireAuthContext } from "@/lib/context";
import { getProfitAndLoss } from "@/lib/reports";
import { currentFiscalYearStart } from "@/lib/fiscal";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";

export default async function ProfitAndLossPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const ctx = await requireAuthContext();
  const toDate = to ? new Date(to + "T00:00:00Z") : new Date();
  const fromDate = from
    ? new Date(from + "T00:00:00Z")
    : currentFiscalYearStart(toDate, ctx.company.fiscalYearStartMonth);

  const { revenue, expense, totalRevenue, totalExpense, netIncome } = await getProfitAndLoss(ctx.company.id, {
    from: fromDate,
    to: toDate,
  });

  return (
    <div>
      <PageHeader
        title="Profit & Loss"
        description="Revenue less expenses for the selected period."
        actions={
          <form className="flex items-center gap-2">
            <Input type="date" name="from" defaultValue={fromDate.toISOString().slice(0, 10)} className="w-40" />
            <span className="text-muted-foreground">to</span>
            <Input type="date" name="to" defaultValue={toDate.toISOString().slice(0, 10)} className="w-40" />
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
                <TableHead>Account</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-surface-muted/70 hover:bg-surface-muted/70">
                <TableCell colSpan={2} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Revenue
                </TableCell>
              </TableRow>
              {revenue.map((r) => (
                <TableRow key={r.accountId}>
                  <TableCell className="pl-6">{r.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.displayBalance, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="font-medium">
                <TableCell>Total revenue</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(totalRevenue, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
              </TableRow>

              <TableRow className="bg-surface-muted/70 hover:bg-surface-muted/70">
                <TableCell colSpan={2} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Expenses
                </TableCell>
              </TableRow>
              {expense.map((r) => (
                <TableRow key={r.accountId}>
                  <TableCell className="pl-6">{r.name}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.displayBalance, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="font-medium">
                <TableCell>Total expenses</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(totalExpense, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
              </TableRow>
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="text-base font-semibold">Net income</TableCell>
                <TableCell
                  className={`text-right text-base font-semibold tabular-nums ${netIncome.lessThan(0) ? "text-risk" : "text-positive"}`}
                >
                  {formatMoney(netIncome, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
