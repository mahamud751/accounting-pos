import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatMoney, sumDecimals } from "@/lib/money";
import { JournalActions } from "./journal-actions";

export default async function JournalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const journal = await prisma.journal.findFirst({
    where: { id, companyId: ctx.company.id },
    include: {
      lines: { include: { account: true, costCenter: true }, orderBy: { lineNo: "asc" } },
      createdBy: true,
      approvedBy: true,
      postedBy: true,
      period: true,
      reversalOf: true,
      reversedBy: true,
    },
  });
  if (!journal) notFound();

  const totalDebit = sumDecimals(journal.lines.map((l) => l.debit));
  const totalCredit = sumDecimals(journal.lines.map((l) => l.credit));

  return (
    <div>
      <PageHeader
        title={journal.number}
        description={`${journal.date.toISOString().slice(0, 10)} · ${journal.source.replace("_", " ")} · Period ${journal.period.name}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={journal.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Cost center</TableHead>
                    <TableHead className="text-right">Debit</TableHead>
                    <TableHead className="text-right">Credit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {journal.lines.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">
                        {l.account.code} · {l.account.name}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{l.description ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{l.costCenter?.code ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.debit.toString() !== "0" ? formatMoney(l.debit, ctx.company.baseCurrency, ctx.company.locale) : ""}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.credit.toString() !== "0" ? formatMoney(l.credit, ctx.company.baseCurrency, ctx.company.locale) : ""}
                      </TableCell>
                    </TableRow>
                  ))}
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
          {journal.memo && (
            <Card className="mt-4">
              <CardContent className="pt-4 text-sm text-muted-foreground">{journal.memo}</CardContent>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created by</span>
                <span>{journal.createdBy.name}</span>
              </div>
              {journal.approvedBy && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Approved by</span>
                  <span>{journal.approvedBy.name}</span>
                </div>
              )}
              {journal.postedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Posted at</span>
                  <span>{journal.postedAt.toLocaleString()}</span>
                </div>
              )}
              {journal.rejectedReason && (
                <div className="rounded-xl bg-risk-bg px-3 py-2.5 text-risk">{journal.rejectedReason}</div>
              )}
              {journal.reversalOf && (
                <div className="text-xs text-muted-foreground">Reverses journal {journal.reversalOf.number}</div>
              )}
              {journal.reversedBy && (
                <div className="text-xs text-muted-foreground">Reversed by journal {journal.reversedBy.number}</div>
              )}
            </CardContent>
          </Card>

          {(journal.status === "SUBMITTED" && can(ctx.role, "journal:approve")) ||
          (journal.status === "POSTED" && can(ctx.role, "journal:reverse")) ? (
            <Card>
              <CardContent className="pt-5">
                <JournalActions
                  journalId={journal.id}
                  status={journal.status}
                  isSubmitter={journal.createdById === ctx.user.id}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
