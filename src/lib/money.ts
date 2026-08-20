import { Prisma } from "@prisma/client";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

export function toDecimal(value: Prisma.Decimal.Value): Decimal {
  return new Decimal(value);
}

export function sumDecimals(values: Prisma.Decimal.Value[]): Decimal {
  return values.reduce((acc: Decimal, v) => acc.plus(v), new Decimal(0));
}

export function formatMoney(
  value: Prisma.Decimal.Value,
  currency: string,
  locale = "en-US"
): string {
  const n = new Decimal(value).toNumber();
  const formatted = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n));
  return n < 0 ? `(${formatted})` : formatted;
}

export function formatNumber(value: Prisma.Decimal.Value, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(new Decimal(value).toNumber());
}
