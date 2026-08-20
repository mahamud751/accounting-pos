"use client";

import type { DocumentSequence } from "@prisma/client";
import { TableCell, TableRow } from "@/components/ui/table";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSequenceAction } from "@/lib/actions/settings-actions";

export function SequenceRow({ sequence, editable }: { sequence: DocumentSequence; editable: boolean }) {
  const preview = `${sequence.prefix}${String(sequence.nextValue).padStart(sequence.padding, "0")}`;
  return (
    <TableRow>
      <TableCell className="font-medium">{sequence.docType.replace("_", " ")}</TableCell>
      <TableCell className="font-mono text-xs">{sequence.prefix}</TableCell>
      <TableCell className="tabular-nums">{sequence.padding}</TableCell>
      <TableCell className="tabular-nums">{sequence.nextValue}</TableCell>
      <TableCell className="font-mono text-xs text-muted-foreground">{preview}</TableCell>
      {editable && (
        <TableCell className="text-right">
          <FormDialog
            triggerLabel="Edit"
            triggerVariant="ghost"
            triggerSize="sm"
            title={`Edit ${sequence.docType} sequence`}
            action={updateSequenceAction}
            submitLabel="Save"
            showPlus={false}
          >
            <input type="hidden" name="id" value={sequence.id} />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`prefix-${sequence.id}`}>Prefix</Label>
              <Input id={`prefix-${sequence.id}`} name="prefix" defaultValue={sequence.prefix} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`padding-${sequence.id}`}>Padding (digits)</Label>
              <Input
                id={`padding-${sequence.id}`}
                name="padding"
                type="number"
                min={1}
                max={10}
                defaultValue={sequence.padding}
                required
              />
            </div>
          </FormDialog>
        </TableCell>
      )}
    </TableRow>
  );
}
