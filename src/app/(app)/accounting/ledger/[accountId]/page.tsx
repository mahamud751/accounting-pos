import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Decimal, formatMoney } from "@/lib/money";

export default async function AccountLedgerPage({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const ctx = await requireAuthContext();
  const account = await prisma.account.findFirst({ where: { id: accountId, companyId: ctx.company.id } });
  if (!account) notFound();

  const lines = await prisma.journalLine.findMany({
    where: { accountId, journal: { status: "POSTED", companyId: ctx.company.id } },
    include: { journal: true },
    orderBy: [{ journal: { date: "asc" } }, { journal: { number: "asc" } }],
  });

  const rows = lines.reduce<Array<(typeof lines)[number] & { running: Decimal }>>((acc, l) => {
    const delta = account.normalBalance === "DEBIT" ? l.debit.minus(l.credit) : l.credit.minus(l.debit);
    const previous = acc.length > 0 ? acc[acc.length - 1].running : new Decimal(0);
    acc.push({ ...l, running: previous.plus(delta) });
    return acc;
  }, []);

  return (
    <div>
      <PageHeader title={`${account.code} · ${account.name}`} description="Posted journal-line activity, oldest first." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Date</TableHead>
                <TableHead>Journal</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Debit</TableHead>
                <TableHead className="text-right">Credit</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-muted-foreground">{r.journal.date.toISOString().slice(0, 10)}</TableCell>
                  <TableCell>
                    <Link href={`/accounting/journals/${r.journal.id}`} className="text-action hover:underline">
                      {r.journal.number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.description ?? r.journal.memo ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.debit.toString() !== "0" ? formatMoney(r.debit, ctx.company.baseCurrency, ctx.company.locale) : ""}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.credit.toString() !== "0" ? formatMoney(r.credit, ctx.company.baseCurrency, ctx.company.locale) : ""}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatMoney(r.running, ctx.company.baseCurrency, ctx.company.locale)}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    No posted activity for this account.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
