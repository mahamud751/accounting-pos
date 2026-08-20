import { prisma } from "@/lib/prisma";
import { Decimal, sumDecimals } from "@/lib/money";
import type { AccountType, NormalBalance } from "@prisma/client";

export type AccountBalanceRow = {
  accountId: string;
  code: string;
  name: string;
  type: AccountType;
  subtype: string | null;
  normalBalance: NormalBalance;
  debit: Decimal;
  credit: Decimal;
  balance: Decimal; // signed per normal balance
};

function netBalance(normalBalance: NormalBalance, debit: Decimal, credit: Decimal): Decimal {
  return normalBalance === "DEBIT" ? debit.minus(credit) : credit.minus(debit);
}

/** The debit/credit direction a given account type increases by, absent any contra accounts. */
function typeNaturalBalance(type: AccountType): NormalBalance {
  return type === "ASSET" || type === "EXPENSE" ? "DEBIT" : "CREDIT";
}

/**
 * Balance expressed in the account TYPE's natural direction rather than the
 * account's own normal balance. A contra account (e.g. Accumulated
 * Depreciation: type ASSET, normal balance CREDIT) has its balance negated
 * here so it correctly reduces — rather than inflates — the type's total
 * when accounts of that type are summed for a financial statement.
 */
function typeSignedBalance(row: AccountBalanceRow): Decimal {
  return row.normalBalance === typeNaturalBalance(row.type) ? row.balance : row.balance.negated();
}

/**
 * Sums posted journal-line activity per account within an optional date
 * window. Report totals are derived only from posted entries (BR-014).
 */
export async function getAccountActivity(
  companyId: string,
  range: { from?: Date; to: Date }
): Promise<AccountBalanceRow[]> {
  const accounts = await prisma.account.findMany({
    where: { companyId },
    orderBy: { code: "asc" },
  });

  const grouped = await prisma.journalLine.groupBy({
    by: ["accountId"],
    where: {
      journal: {
        companyId,
        status: "POSTED",
        date: { gte: range.from, lte: range.to },
      },
    },
    _sum: { debit: true, credit: true },
  });

  const sums = new Map(grouped.map((g) => [g.accountId, g._sum]));

  return accounts.map((a) => {
    const s = sums.get(a.id);
    const debit = new Decimal(s?.debit ?? 0);
    const credit = new Decimal(s?.credit ?? 0);
    return {
      accountId: a.id,
      code: a.code,
      name: a.name,
      type: a.type,
      subtype: a.subtype,
      normalBalance: a.normalBalance,
      debit,
      credit,
      balance: netBalance(a.normalBalance, debit, credit),
    };
  });
}

export async function getTrialBalance(companyId: string, asOfDate: Date) {
  const rows = await getAccountActivity(companyId, { to: asOfDate });
  const nonZero = rows.filter((r) => !r.debit.equals(0) || !r.credit.equals(0));

  // Present each account's net balance on the debit or credit column
  // depending on the sign of its balance (a debit-normal account with a
  // negative net balance is, in effect, sitting on the credit side).
  const presented = nonZero.map((r) => {
    const isDebitSide =
      r.normalBalance === "DEBIT" ? r.balance.greaterThanOrEqualTo(0) : r.balance.lessThan(0);
    const debitCol = isDebitSide ? r.balance.abs() : new Decimal(0);
    const creditCol = isDebitSide ? new Decimal(0) : r.balance.abs();
    return { ...r, debitCol, creditCol };
  });
  const totalDebitCol = sumDecimals(presented.map((r) => r.debitCol));
  const totalCreditCol = sumDecimals(presented.map((r) => r.creditCol));
  return { rows: presented, totalDebit: totalDebitCol, totalCredit: totalCreditCol };
}

export type StatementRow = AccountBalanceRow & { displayBalance: Decimal };

function withDisplayBalance(rows: AccountBalanceRow[]): StatementRow[] {
  return rows.map((r) => ({ ...r, displayBalance: typeSignedBalance(r) }));
}

export async function getProfitAndLoss(
  companyId: string,
  range: { from: Date; to: Date }
) {
  const rows = await getAccountActivity(companyId, range);
  const revenue = withDisplayBalance(rows.filter((r) => r.type === "REVENUE" && !r.balance.equals(0)));
  const expense = withDisplayBalance(rows.filter((r) => r.type === "EXPENSE" && !r.balance.equals(0)));
  const totalRevenue = sumDecimals(revenue.map((r) => r.displayBalance));
  const totalExpense = sumDecimals(expense.map((r) => r.displayBalance));
  const netIncome = totalRevenue.minus(totalExpense);
  return { revenue, expense, totalRevenue, totalExpense, netIncome };
}

export async function getBalanceSheet(companyId: string, asOfDate: Date, fiscalYearStart: Date) {
  const rows = await getAccountActivity(companyId, { to: asOfDate });
  const assets = withDisplayBalance(rows.filter((r) => r.type === "ASSET" && !r.balance.equals(0)));
  const liabilities = withDisplayBalance(rows.filter((r) => r.type === "LIABILITY" && !r.balance.equals(0)));
  const equity = withDisplayBalance(rows.filter((r) => r.type === "EQUITY" && !r.balance.equals(0)));

  const totalAssets = sumDecimals(assets.map((r) => r.displayBalance));
  const totalLiabilities = sumDecimals(liabilities.map((r) => r.displayBalance));
  const totalEquityBooked = sumDecimals(equity.map((r) => r.displayBalance));

  // Current-year net income not yet closed to retained earnings is shown as
  // a computed equity line so the statement balances in real time.
  const ytd = await getProfitAndLoss(companyId, { from: fiscalYearStart, to: asOfDate });

  const totalEquity = totalEquityBooked.plus(ytd.netIncome);

  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquity,
    currentYearEarnings: ytd.netIncome,
    balanced: totalAssets.equals(totalLiabilities.plus(totalEquity)),
  };
}

export type AgingBucket = "current" | "d1_30" | "d31_60" | "d61_90" | "d90_plus";

export function bucketForDueDate(dueDate: Date, asOfDate: Date): AgingBucket {
  const days = Math.floor((asOfDate.getTime() - dueDate.getTime()) / 86_400_000);
  if (days <= 0) return "current";
  if (days <= 30) return "d1_30";
  if (days <= 60) return "d31_60";
  if (days <= 90) return "d61_90";
  return "d90_plus";
}

export async function getArAging(companyId: string, asOfDate: Date) {
  const invoices = await prisma.salesInvoice.findMany({
    where: {
      companyId,
      status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] },
      date: { lte: asOfDate },
    },
    include: { customer: true },
    orderBy: { dueDate: "asc" },
  });

  return invoices
    .map((inv) => ({
      invoiceId: inv.id,
      number: inv.number,
      customerName: inv.customer.name,
      date: inv.date,
      dueDate: inv.dueDate,
      total: inv.total,
      outstanding: new Decimal(inv.total).minus(inv.amountPaid),
      bucket: bucketForDueDate(inv.dueDate, asOfDate),
    }))
    .filter((r) => r.outstanding.greaterThan(0));
}

export async function getApAging(companyId: string, asOfDate: Date) {
  const bills = await prisma.purchaseBill.findMany({
    where: {
      companyId,
      status: { in: ["APPROVED", "PARTIALLY_PAID", "OVERDUE"] },
      date: { lte: asOfDate },
    },
    include: { vendor: true },
    orderBy: { dueDate: "asc" },
  });

  return bills
    .map((bill) => ({
      billId: bill.id,
      number: bill.number,
      vendorName: bill.vendor.name,
      date: bill.date,
      dueDate: bill.dueDate,
      total: bill.total,
      outstanding: new Decimal(bill.total).minus(bill.amountPaid),
      bucket: bucketForDueDate(bill.dueDate, asOfDate),
    }))
    .filter((r) => r.outstanding.greaterThan(0));
}

export function sumBuckets<T extends { bucket: AgingBucket; outstanding: Decimal }>(rows: T[]) {
  const buckets: Record<AgingBucket, Decimal> = {
    current: new Decimal(0),
    d1_30: new Decimal(0),
    d31_60: new Decimal(0),
    d61_90: new Decimal(0),
    d90_plus: new Decimal(0),
  };
  for (const r of rows) buckets[r.bucket] = buckets[r.bucket].plus(r.outstanding);
  return buckets;
}
