import { Fragment } from "react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableEmpty,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { BookOpen } from "lucide-react";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createAccountAction } from "@/lib/actions/settings-actions";
import { AccountActiveToggle } from "./account-active-toggle";

const TYPE_ORDER = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"] as const;
const TYPE_LABEL: Record<string, string> = {
  ASSET: "Assets",
  LIABILITY: "Liabilities",
  EQUITY: "Equity",
  REVENUE: "Revenue",
  EXPENSE: "Expenses",
};

export default async function ChartOfAccountsPage() {
  const ctx = await requireAuthContext();
  const accounts = await prisma.account.findMany({
    where: { companyId: ctx.company.id },
    orderBy: { code: "asc" },
  });
  const manage = can(ctx.role, "settings:manage");

  return (
    <div>
      <PageHeader
        title="Chart of Accounts"
        description="Hierarchical account structure for this company's ledger."
        actions={
          manage ? (
            <FormDialog
              triggerLabel="New account"
              title="New account"
              description="Accounts post to the general ledger. Normal balance is set automatically from account type."
              action={createAccountAction}
              icon={<BookOpen className="h-5 w-5" />}
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="code">Code</Label>
                  <Input id="code" name="code" placeholder="1010" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="type">Type</Label>
                  <Select id="type" name="type" required defaultValue="ASSET">
                    {TYPE_ORDER.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" placeholder="Cash and cash equivalents" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="subtype">Subtype</Label>
                  <Input id="subtype" name="subtype" placeholder="Current asset" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="controlType">Control account</Label>
                  <Select id="controlType" name="controlType" defaultValue="NONE">
                    <option value="NONE">None</option>
                    <option value="AR">Accounts Receivable</option>
                    <option value="AP">Accounts Payable</option>
                    <option value="BANK">Bank / Cash</option>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="parentId">Parent account</Label>
                <Select id="parentId" name="parentId" defaultValue="">
                  <option value="">— Top level —</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </Select>
              </div>
            </FormDialog>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Subtype</TableHead>
                <TableHead>Normal balance</TableHead>
                <TableHead>Control</TableHead>
                <TableHead>Status</TableHead>
                {manage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {TYPE_ORDER.map((type) => {
                const rows = accounts.filter((a) => a.type === type);
                if (rows.length === 0) return null;
                return (
                  <Fragment key={type}>
                    <TableRow className="bg-surface-muted/70 hover:bg-surface-muted/70">
                      <TableCell colSpan={manage ? 7 : 6} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {TYPE_LABEL[type]}
                      </TableCell>
                    </TableRow>
                    {rows.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs tabular-nums">{a.code}</TableCell>
                        <TableCell className="font-medium">
                          {a.parentId && <span className="mr-1.5 text-muted-foreground">↳</span>}
                          {a.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{a.subtype ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{a.normalBalance}</TableCell>
                        <TableCell>
                          {a.controlType ? (
                            <span className="inline-flex items-center rounded-full bg-info-bg px-2 py-0.5 text-xs font-medium text-info">
                              {a.controlType}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={a.active ? "ACTIVE" : "INACTIVE"} />
                        </TableCell>
                        {manage && (
                          <TableCell className="text-right">
                            <AccountActiveToggle accountId={a.id} active={a.active} />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </Fragment>
                );
              })}
              {accounts.length === 0 && (
                <TableEmpty colSpan={7} title="No accounts yet" description="Add the first GL account for this company." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
