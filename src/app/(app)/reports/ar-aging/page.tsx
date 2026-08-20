import { requireAuthContext } from "@/lib/context";
import { getArAging, sumBuckets, type AgingBucket } from "@/lib/reports";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter, TableEmpty } from "@/components/ui/table";
import { formatMoney, sumDecimals } from "@/lib/money";
import { KpiCard } from "@/components/finance/kpi-card";

const BUCKET_LABELS: Record<AgingBucket, string> = {
  current: "Current",
  d1_30: "1–30 days",
  d31_60: "31–60 days",
  d61_90: "61–90 days",
  d90_plus: "90+ days",
};

const BUCKET_TONE: Record<AgingBucket, "positive" | "info" | "warning" | "risk"> = {
  current: "positive",
  d1_30: "info",
  d31_60: "warning",
  d61_90: "warning",
  d90_plus: "risk",
};

export default async function ArAgingPage() {
  const ctx = await requireAuthContext();
  const asOfDate = new Date();
  const rows = await getArAging(ctx.company.id, asOfDate);
  const buckets = sumBuckets(rows);
  const total = sumDecimals(Object.values(buckets));

  return (
    <div>
      <PageHeader title="AR Aging" description={`Outstanding customer invoices as of ${asOfDate.toISOString().slice(0, 10)}.`} />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
        {(Object.keys(BUCKET_LABELS) as AgingBucket[]).map((b) => (
          <KpiCard
            key={b}
            label={BUCKET_LABELS[b]}
            value={formatMoney(buckets[b], ctx.company.baseCurrency, ctx.company.locale)}
            tone={BUCKET_TONE[b]}
          />
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Due date</TableHead>
                <TableHead>Bucket</TableHead>
                <TableHead className="text-right">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.invoiceId}>
                  <TableCell className="font-medium">{r.number}</TableCell>
                  <TableCell>{r.customerName}</TableCell>
                  <TableCell className="text-muted-foreground">{r.dueDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="text-muted-foreground">{BUCKET_LABELS[r.bucket]}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.outstanding, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableEmpty colSpan={5} title="No outstanding invoices" description="Issued invoices with a remaining balance will show here." />
              )}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4}>Total</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(total, ctx.company.baseCurrency, ctx.company.locale)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
