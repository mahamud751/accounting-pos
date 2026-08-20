import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Tags } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCostCenterAction } from "@/lib/actions/settings-actions";

export default async function CostCentersPage() {
  const ctx = await requireAuthContext();
  const costCenters = await prisma.costCenter.findMany({
    where: { companyId: ctx.company.id },
    orderBy: { code: "asc" },
  });
  const manage = can(ctx.role, "settings:manage");

  return (
    <div>
      <PageHeader
        title="Cost Centers"
        description="Dimension used to tag journal lines for departmental and project reporting."
        actions={
          manage ? (
            <FormDialog triggerLabel="New cost center" title="New cost center" description="Tag journal lines for departmental reporting." icon={<Tags className="h-5 w-5" />} action={createCostCenterAction}>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="code">Code</Label>
                <Input id="code" name="code" placeholder="CC-OPS" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" placeholder="Operations" required />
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
                <TableHead className="w-32">Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {costCenters.map((cc) => (
                <TableRow key={cc.id}>
                  <TableCell className="font-mono text-xs">{cc.code}</TableCell>
                  <TableCell className="font-medium">{cc.name}</TableCell>
                  <TableCell>
                    <StatusBadge status={cc.active ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                </TableRow>
              ))}
              {costCenters.length === 0 && (
                <TableEmpty colSpan={3} title="No cost centers yet" description="Create a cost center to tag journal lines." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
