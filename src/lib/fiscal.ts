/** Computes the start date of the fiscal year containing `asOf`, given the company's fiscal-year start month (1-12). */
export function currentFiscalYearStart(asOf: Date, fiscalYearStartMonth: number): Date {
  const month = fiscalYearStartMonth - 1; // 0-indexed
  const year =
    asOf.getUTCMonth() < month || (asOf.getUTCMonth() === month && asOf.getUTCDate() < 1) ? asOf.getUTCFullYear() - 1 : asOf.getUTCFullYear();
  return new Date(Date.UTC(year, month, 1));
}
