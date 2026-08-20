import Link from "next/link";
import { Banknote, CircleAlert, CreditCard, TrendingUp, Users, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { getAccountActivity, getArAging, getApAging, sumBuckets, getProfitAndLoss } from "@/lib/reports";
import { currentFiscalYearStart } from "@/lib/fiscal";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney, sumDecimals } from "@/lib/money";
import { KpiCard } from "@/components/finance/kpi-card";
import { PnlTrendChart } from "@/components/finance/pnl-trend-chart";

export default async function DashboardPage() {
  const ctx = await requireAuthContext();
  const today = new Date();
  const fiscalYearStart = currentFiscalYearStart(today, ctx.company.fiscalYearStartMonth);

  const [activity, arRows, apRows, ytd, recentJournals, unpostedDrafts, controlAccounts, monthlyTrend] = await Promise.all([
    getAccountActivity(ctx.company.id, { to: today }),
    getArAging(ctx.company.id, today),
    getApAging(ctx.company.id, today),
    getProfitAndLoss(ctx.company.id, { from: fiscalYearStart, to: today }),
    prisma.journal.findMany({
      where: { companyId: ctx.company.id },
      include: { lines: true, createdBy: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.journal.count({ where: { companyId: ctx.company.id, status: "SUBMITTED" } }),
    prisma.account.findMany({ where: { companyId: ctx.company.id, isControlAccount: true } }),
    Promise.all(
      Array.from({ length: 6 }).map(async (_, idx) => {
        const monthsAgo = 5 - idx;
        const periodStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, 1));
        const periodEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo + 1, 0));
        const pnl = await getProfitAndLoss(ctx.company.id, { from: periodStart, to: periodEnd });
        return {
          month: periodStart.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
          revenue: pnl.totalRevenue.toNumber(),
          expense: pnl.totalExpense.toNumber(),
        };
      })
    ),
  ]);

  const bankAccounts = await prisma.financialAccount.findMany({ where: { companyId: ctx.company.id, active: true } });
  const cashPosition = sumDecimals(
    bankAccounts.map((b) => activity.find((a) => a.accountId === b.accountId)?.balance ?? 0)
  );

  const arTotal = sumDecimals(arRows.map((r) => r.outstanding));
  const apTotal = sumDecimals(apRows.map((r) => r.outstanding));
  const arBuckets = sumBuckets(arRows);
  const overdueAr = arBuckets.d1_30.plus(arBuckets.d31_60).plus(arBuckets.d61_90).plus(arBuckets.d90_plus);

  const missingControlTypes = (["AR", "AP", "BANK"] as const).filter(
    (t) => !controlAccounts.some((a) => a.controlType === t)
  );

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard"
        description={`${ctx.company.name} · ${today.toLocaleDateString(ctx.company.locale, { dateStyle: "long" })}`}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Cash position"
          value={formatMoney(cashPosition, ctx.company.baseCurrency, ctx.company.locale)}
          tone="positive"
          icon={<Wallet className="h-5 w-5" />}
        />
        <KpiCard
          label="AR outstanding"
          value={formatMoney(arTotal, ctx.company.baseCurrency, ctx.company.locale)}
          tone="info"
          helper={`${formatMoney(overdueAr, ctx.company.baseCurrency, ctx.company.locale)} overdue`}
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          label="AP outstanding"
          value={formatMoney(apTotal, ctx.company.baseCurrency, ctx.company.locale)}
          tone="warning"
          icon={<CreditCard className="h-5 w-5" />}
        />
        <KpiCard
          label="Net income (YTD)"
          value={formatMoney(ytd.netIncome, ctx.company.baseCurrency, ctx.company.locale)}
          tone={ytd.netIncome.greaterThanOrEqualTo(0) ? "positive" : "risk"}
          icon={ytd.netIncome.greaterThanOrEqualTo(0) ? <TrendingUp className="h-5 w-5" /> : <Banknote className="h-5 w-5" />}
        />
      </div>

      {(unpostedDrafts > 0 || missingControlTypes.length > 0) && (
        <Card className="mb-6 border-warning/20 bg-warning-bg/50">
          <CardContent className="flex items-start gap-3 pt-5 text-sm">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
              <CircleAlert className="h-4 w-4" />
            </span>
            <div className="flex flex-col gap-1.5">
              {unpostedDrafts > 0 && (
                <p>
                  <Link href="/accounting/journals" className="font-medium text-warning hover:underline">
                    {unpostedDrafts} journal{unpostedDrafts === 1 ? "" : "s"}
                  </Link>{" "}
                  awaiting approval.
                </p>
              )}
              {missingControlTypes.length > 0 && (
                <p>
                  Missing control account{missingControlTypes.length > 1 ? "s" : ""}:{" "}
                  <span className="font-medium text-warning">{missingControlTypes.join(", ")}</span>. Configure in{" "}
                  <Link href="/accounting/chart-of-accounts" className="font-medium text-warning hover:underline">
                    Chart of Accounts
                  </Link>
                  .
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Revenue vs. expense</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">Last 6 months · posted journals only</p>
            </div>
          </CardHeader>
          <CardContent>
            <PnlTrendChart data={monthlyTrend} currency={ctx.company.baseCurrency} locale={ctx.company.locale} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent journals</CardTitle>
            <Link href="/accounting/journals" className="text-xs font-medium text-action hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 px-3 pb-3 sm:px-3">
            {recentJournals.map((j) => {
              const total = sumDecimals(j.lines.map((l) => l.debit));
              return (
                <Link
                  key={j.id}
                  href={`/accounting/journals/${j.id}`}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-surface-muted"
                >
                  <div className="min-w-0">
                    <div className="font-medium tracking-tight">{j.number}</div>
                    <div className="truncate text-xs text-muted-foreground">{j.createdBy.name}</div>
                  </div>
                  <div className="ml-3 flex flex-col items-end gap-1">
                    <span className="tabular-nums text-[13px] font-medium">
                      {formatMoney(total, ctx.company.baseCurrency, ctx.company.locale)}
                    </span>
                    <StatusBadge status={j.status} />
                  </div>
                </Link>
              );
            })}
            {recentJournals.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">No journals yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
