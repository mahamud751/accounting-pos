"use client";

import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/money";

export function PnlTrendChart({
  data,
  currency,
  locale,
}: {
  data: { month: string; revenue: number; expense: number }[];
  currency: string;
  locale: string;
}) {
  const hasData = data.some((d) => d.revenue !== 0 || d.expense !== 0);

  if (!hasData) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">No posted activity yet</span>
        <span>Revenue and expense will appear once journals post.</span>
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--positive)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--positive)" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--risk)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--risk)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 8" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            tickFormatter={(v) => new Intl.NumberFormat(locale, { notation: "compact" }).format(v)}
            width={48}
          />
          <Tooltip
            formatter={(value) => formatMoney(Number(value), currency, locale)}
            contentStyle={{
              borderRadius: 12,
              borderColor: "var(--border)",
              fontSize: 12,
              background: "var(--surface)",
              boxShadow: "0 16px 40px rgba(11, 18, 32, 0.12)",
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="var(--positive)"
            strokeWidth={2}
            fill="url(#revFill)"
          />
          <Area
            type="monotone"
            dataKey="expense"
            name="Expense"
            stroke="var(--risk)"
            strokeWidth={2}
            fill="url(#expFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
