import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Percent } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createTaxCodeAction } from "@/lib/actions/settings-actions";

export default async function TaxCodesPage() {
  const ctx = await requireAuthContext();
  const [taxCodes, accounts] = await Promise.all([
    prisma.taxCode.findMany({ where: { companyId: ctx.company.id }, include: { account: true }, orderBy: { code: "asc" } }),
    prisma.account.findMany({
      where: { companyId: ctx.company.id, type: { in: ["LIABILITY", "ASSET"] } },
      orderBy: { code: "asc" },
    }),
  ]);
  const manage = can(ctx.role, "settings:manage");

  return (
    <div>
      <PageHeader
        title="Tax Codes"
        description="Configurable VAT / withholding rates mapped to liability or receivable accounts. No legal rate is hard-coded."
        actions={
          manage ? (
            <FormDialog triggerLabel="New tax code" title="New tax code" description="Map a rate to a liability or receivable account." icon={<Percent className="h-5 w-5" />} action={createTaxCodeAction}>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="code">Code</Label>
                  <Input id="code" name="code" placeholder="VAT15" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ratePercent">Rate %</Label>
                  <Input id="ratePercent" name="ratePercent" type="number" step="0.01" placeholder="15" required />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" placeholder="Standard VAT 15%" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="appliesTo">Applies to</Label>
                  <Select id="appliesTo" name="appliesTo" defaultValue="BOTH">
                    <option value="SALES">Sales (output)</option>
                    <option value="PURCHASE">Purchase (input)</option>
                    <option value="BOTH">Both</option>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="accountId">Tax account</Label>
                  <Select id="accountId" name="accountId" required>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </Select>
                </div>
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
                <TableHead className="text-right">Rate</TableHead>
                <TableHead>Applies to</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {taxCodes.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-mono text-xs">{t.code}</TableCell>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{t.ratePercent.toString()}%</TableCell>
                  <TableCell className="text-muted-foreground">{t.appliesTo}</TableCell>
                  <TableCell className="text-muted-foreground">{t.account.code} · {t.account.name}</TableCell>
                  <TableCell>
                    <StatusBadge status={t.active ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                </TableRow>
              ))}
              {taxCodes.length === 0 && (
                <TableEmpty colSpan={6} title="No tax codes yet" description="Add a VAT or withholding rate mapped to a GL account." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
