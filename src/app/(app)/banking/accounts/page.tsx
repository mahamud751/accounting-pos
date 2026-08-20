import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { getAccountActivity } from "@/lib/reports";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Landmark } from "lucide-react";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createFinancialAccountAction } from "@/lib/actions/banking-actions";
import { formatMoney } from "@/lib/money";

export default async function BankingAccountsPage() {
  const ctx = await requireAuthContext();
  const [accounts, glAccounts, activity] = await Promise.all([
    prisma.financialAccount.findMany({ where: { companyId: ctx.company.id }, include: { glAccount: true }, orderBy: { name: "asc" } }),
    prisma.account.findMany({
      where: { companyId: ctx.company.id, active: true, controlType: "BANK" },
      orderBy: { code: "asc" },
    }),
    getAccountActivity(ctx.company.id, { to: new Date() }),
  ]);
  const balanceByGl = new Map(activity.map((a) => [a.accountId, a.balance]));
  const manage = can(ctx.role, "bank:manage");

  return (
    <div>
      <PageHeader
        title="Banking Accounts"
        description="Bank, cash, mobile-money and card accounts, each linked to a GL control account."
        actions={
          manage ? (
            <FormDialog triggerLabel="New account" title="New financial account" description="Link a bank, cash, card or mobile-money account to a GL control account." icon={<Landmark className="h-5 w-5" />} action={createFinancialAccountAction}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" placeholder="Operating account — DBBL" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="type">Type</Label>
                  <Select id="type" name="type" defaultValue="BANK">
                    <option value="BANK">Bank</option>
                    <option value="CASH">Cash</option>
                    <option value="MOBILE_MONEY">Mobile money</option>
                    <option value="CARD">Card</option>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="accountId">GL account</Label>
                  <Select id="accountId" name="accountId" required>
                    {glAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="bankName">Bank name</Label>
                  <Input id="bankName" name="bankName" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="accountNumber">Account number</Label>
                  <Input id="accountNumber" name="accountNumber" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="openingBalance">Opening balance (informational)</Label>
                <Input id="openingBalance" name="openingBalance" type="number" step="0.01" defaultValue={0} />
              </div>
            </FormDialog>
          ) : undefined
        }
      />
      {glAccounts.length === 0 && manage && (
        <p className="mb-4 rounded-xl border border-warning/20 bg-warning-bg px-4 py-3 text-sm text-warning">
          No account is marked as a &quot;BANK&quot; control account yet. Mark one in Chart of Accounts before adding a financial
          account.
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.map((a) => (
          <Link key={a.id} href={`/banking/accounts/${a.id}`}>
            <Card className="h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float">
              <CardContent className="pt-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {a.type.replace("_", " ")}
                </div>
                <div className="mt-1.5 text-base font-semibold tracking-tight">{a.name}</div>
                <div className="text-xs text-muted-foreground">{a.bankName ?? a.glAccount.code}</div>
                <div className="mt-5 text-2xl font-semibold tracking-tight tabular-nums">
                  {formatMoney(balanceByGl.get(a.accountId) ?? 0, a.currency, ctx.company.locale)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">GL balance</div>
              </CardContent>
            </Card>
          </Link>
        ))}
        {accounts.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-10 text-center text-muted-foreground">No financial accounts yet.</CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
