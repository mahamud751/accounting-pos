import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Clock } from "lucide-react";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createFiscalYearWithMonthlyPeriodsAction } from "@/lib/actions/settings-actions";
import { PeriodStatusSelect } from "./period-status-select";

export default async function PeriodsPage() {
  const ctx = await requireAuthContext();
  const fiscalYears = await prisma.fiscalYear.findMany({
    where: { companyId: ctx.company.id },
    include: { periods: { orderBy: { startDate: "asc" } } },
    orderBy: { startDate: "desc" },
  });
  const canClose = can(ctx.role, "period:close");

  return (
    <div>
      <PageHeader
        title="Fiscal Years & Periods"
        description="Open, soft-close and hard-close states protect reporting periods from unauthorized postings."
        actions={
          canClose ? (
            <FormDialog
              triggerLabel="New fiscal year"
              title="New fiscal year"
              description="Creates 12 monthly accounting periods automatically."
              action={createFiscalYearWithMonthlyPeriodsAction}
              icon={<Clock className="h-5 w-5" />}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" placeholder="FY2026" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="startDate">Start date</Label>
                <Input id="startDate" name="startDate" type="date" required />
              </div>
            </FormDialog>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-6">
        {fiscalYears.map((fy) => (
          <Card key={fy.id}>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base">{fy.name}</CardTitle>
              <span className="text-xs text-muted-foreground">
                {fy.startDate.toISOString().slice(0, 10)} → {fy.endDate.toISOString().slice(0, 10)}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Status</TableHead>
                    {canClose && <TableHead className="text-right">Change status</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fy.periods.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-muted-foreground">{p.startDate.toISOString().slice(0, 10)}</TableCell>
                      <TableCell className="text-muted-foreground">{p.endDate.toISOString().slice(0, 10)}</TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      {canClose && (
                        <TableCell className="text-right">
                          <PeriodStatusSelect periodId={p.id} status={p.status} />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
        {fiscalYears.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center py-14 text-center">
              <p className="text-sm font-medium text-foreground">No fiscal years configured yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Create a fiscal year to open monthly posting periods.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
