import Link from "next/link";
import { ListChecks } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { EditorDialog } from "@/components/finance/editor-dialog";
import { formatMoney, sumDecimals } from "@/lib/money";
import { JournalEditor } from "./new/journal-editor";

export default async function JournalsPage() {
  const ctx = await requireAuthContext();
  const create = can(ctx.role, "journal:create");
  const [journals, accounts, costCenters] = await Promise.all([
    prisma.journal.findMany({
      where: { companyId: ctx.company.id },
      include: { lines: true, createdBy: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    create
      ? prisma.account.findMany({
          where: { companyId: ctx.company.id, active: true },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
    create
      ? prisma.costCenter.findMany({
          where: { companyId: ctx.company.id, active: true },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <div>
      <PageHeader
        title="Journals"
        description="Manual and system-generated journal entries. Submitted journals require an approver other than the creator."
        actions={
          create ? (
            <EditorDialog
              triggerLabel="New journal"
              title="New journal"
              description="Balanced double-entry posting. Debits must equal credits."
              icon={<ListChecks className="h-5 w-5" />}
            >
              <JournalEditor
                embedded
                accounts={accounts.map((a) => ({ id: a.id, code: a.code, name: a.name, controlType: a.controlType }))}
                costCenters={costCenters.map((c) => ({ id: c.id, code: c.code, name: c.name }))}
                currency={ctx.company.baseCurrency}
                locale={ctx.company.locale}
              />
            </EditorDialog>
          ) : undefined
        }
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Memo</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Created by</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {journals.map((j) => {
                const total = sumDecimals(j.lines.map((l) => l.debit));
                return (
                  <TableRow key={j.id}>
                    <TableCell>
                      <Link href={`/accounting/journals/${j.id}`} className="font-medium text-action hover:underline">
                        {j.number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{j.date.toISOString().slice(0, 10)}</TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground">{j.memo ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{j.source.replace("_", " ")}</TableCell>
                    <TableCell className="text-muted-foreground">{j.createdBy.name}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(total, ctx.company.baseCurrency, ctx.company.locale)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={j.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
              {journals.length === 0 && (
                <TableEmpty colSpan={7} title="No journals yet" description="Submit a balanced journal to start the approval flow." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
