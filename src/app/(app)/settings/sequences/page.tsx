import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SequenceRow } from "./sequence-row";

export default async function SequencesPage() {
  const ctx = await requireAuthContext();
  const sequences = await prisma.documentSequence.findMany({
    where: { companyId: ctx.company.id },
    orderBy: { docType: "asc" },
  });
  const manage = can(ctx.role, "settings:manage");

  return (
    <div>
      <PageHeader
        title="Document Sequences"
        description="Numbering prefix and padding per document type. Numbers are assigned atomically at posting time."
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document type</TableHead>
                <TableHead>Prefix</TableHead>
                <TableHead>Padding</TableHead>
                <TableHead>Next number</TableHead>
                <TableHead>Preview</TableHead>
                {manage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sequences.map((s) => (
                <SequenceRow key={s.id} sequence={s} editable={manage} />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
