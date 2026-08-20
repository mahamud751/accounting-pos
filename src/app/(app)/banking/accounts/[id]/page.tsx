import { notFound } from "next/navigation";
import { Plus, Scale } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { getAccountActivity } from "@/lib/reports";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addBankTransactionAction, startReconciliationAction } from "@/lib/actions/banking-actions";
import { formatMoney } from "@/lib/money";
import { BankTransactionRow } from "./bank-transaction-row";
import { ReconciliationRow } from "./reconciliation-row";

export default async function BankingAccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuthContext();
  const account = await prisma.financialAccount.findFirst({
    where: { id, companyId: ctx.company.id },
    include: { glAccount: true },
  });
  if (!account) notFound();

  const [transactions, reconciliations, activity] = await Promise.all([
    prisma.bankTransaction.findMany({
      where: { financialAccountId: account.id },
      orderBy: { date: "desc" },
      take: 100,
    }),
    prisma.reconciliation.findMany({
      where: { financialAccountId: account.id },
      orderBy: { periodEnd: "desc" },
    }),
    getAccountActivity(ctx.company.id, { to: new Date() }),
  ]);

  const [allPostedLines, matchedTransactions] = await Promise.all([
    prisma.journalLine.findMany({
      where: { accountId: account.accountId, journal: { status: "POSTED" } },
      include: { journal: true },
      orderBy: { journal: { date: "desc" } },
      take: 500,
    }),
    prisma.bankTransaction.findMany({
      where: { financialAccountId: account.id, matchedJournalLineId: { not: null } },
      select: { matchedJournalLineId: true },
    }),
  ]);
  const matchedLineIds = new Set(matchedTransactions.map((m) => m.matchedJournalLineId));
  const unmatchedJournalLines = allPostedLines.filter((l) => !matchedLineIds.has(l.id));

  const glBalance = activity.find((a) => a.accountId === account.accountId)?.balance ?? 0;
  const manage = can(ctx.role, "bank:manage");

  return (
    <div>
      <PageHeader
        title={account.name}
        description={`${account.type.replace("_", " ")} · ${account.bankName ?? ""} ${account.accountNumber ?? ""} · GL: ${account.glAccount.code}`}
        actions={
          <div className="text-right">
            <div className="text-xl font-semibold tabular-nums">{formatMoney(glBalance, account.currency, ctx.company.locale)}</div>
            <div className="text-xs text-muted-foreground">GL balance</div>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {manage && (
          <>
            <FormDialog triggerLabel="Add statement line" title="Add bank statement line" description="Enter a bank movement to match against the ledger." icon={<Plus className="h-5 w-5" />} action={addBankTransactionAction}>
              <input type="hidden" name="financialAccountId" value={account.id} />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="date">Date</Label>
                <Input id="date" name="date" type="date" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description</Label>
                <Input id="description" name="description" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="counterparty">Counterparty</Label>
                <Input id="counterparty" name="counterparty" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="amount">Amount (negative for withdrawals)</Label>
                <Input id="amount" name="amount" type="number" step="0.01" required />
              </div>
            </FormDialog>
            <FormDialog
              triggerLabel="Start reconciliation"
              triggerVariant="outline"
              title="Start reconciliation"
              description="Enter the closing balance from your bank statement."
              action={startReconciliationAction}
              icon={<Scale className="h-5 w-5" />}
              showPlus={false}
            >
              <input type="hidden" name="financialAccountId" value={account.id} />
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="periodEnd">Statement period end</Label>
                <Input id="periodEnd" name="periodEnd" type="date" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="statementBalance">Statement closing balance</Label>
                <Input id="statementBalance" name="statementBalance" type="number" step="0.01" required />
              </div>
            </FormDialog>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Statement lines</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    {manage && <TableHead className="text-right">Match</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((t) => (
                    <BankTransactionRow
                      key={t.id}
                      transaction={{
                        id: t.id,
                        date: t.date.toISOString().slice(0, 10),
                        description: t.description,
                        amount: t.amount.toString(),
                        status: t.status,
                      }}
                      candidates={unmatchedJournalLines.map((l) => ({
                        id: l.id,
                        label: `${l.journal.number} · ${l.journal.date.toISOString().slice(0, 10)} · ${formatMoney(
                          l.debit.toString() !== "0" ? l.debit : l.credit,
                          account.currency,
                          ctx.company.locale
                        )}`,
                      }))}
                      editable={manage}
                      currency={account.currency}
                      locale={ctx.company.locale}
                    />
                  ))}
                  {transactions.length === 0 && (
                    <TableEmpty colSpan={5} title="No statement lines yet" description="Add a bank movement to start matching." />
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Reconciliations</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {reconciliations.map((r) => (
              <ReconciliationRow
                key={r.id}
                reconciliation={{
                  id: r.id,
                  periodEnd: r.periodEnd.toISOString().slice(0, 10),
                  statementBalance: r.statementBalance.toString(),
                  bookBalance: r.bookBalance.toString(),
                  status: r.status,
                }}
                editable={manage}
                currency={account.currency}
                locale={ctx.company.locale}
              />
            ))}
            {reconciliations.length === 0 && (
              <p className="text-sm text-muted-foreground">No reconciliations started yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
