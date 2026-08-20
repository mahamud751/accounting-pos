import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableEmpty } from "@/components/ui/table";

export default async function AuditLogPage() {
  const ctx = await requireAuthContext();
  const events = await prisma.auditEvent.findMany({
    where: { organizationId: ctx.organizationId },
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description="Append-only record of every configuration, workflow and financial action."
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Object</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="text-xs text-muted-foreground tabular-nums">
                    {e.createdAt.toLocaleString()}
                  </TableCell>
                  <TableCell>{e.user?.name ?? "System"}</TableCell>
                  <TableCell className="font-mono text-xs">{e.action}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {e.entityType} · {e.entityId.slice(0, 10)}…
                  </TableCell>
                </TableRow>
              ))}
              {events.length === 0 && (
                <TableEmpty colSpan={4} title="No audit events yet" description="Mutations across the organization will appear here." />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
