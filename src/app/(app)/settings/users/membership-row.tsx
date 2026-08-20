"use client";

import { useTransition } from "react";
import type { Role } from "@prisma/client";
import { TableCell, TableRow } from "@/components/ui/table";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { roleLabel } from "@/lib/permissions";
import { removeMembershipAction, updateMembershipRoleAction } from "@/lib/actions/settings-actions";

export function MembershipRow({
  membership,
  editable,
  isSelf,
  roles,
}: {
  membership: { id: string; role: Role; name: string; email: string };
  editable: boolean;
  isSelf: boolean;
  roles: readonly Role[];
}) {
  const [pending, startTransition] = useTransition();

  return (
    <TableRow>
      <TableCell className="font-medium">
        {membership.name} {isSelf && <span className="text-xs text-muted-foreground">(you)</span>}
      </TableCell>
      <TableCell className="text-muted-foreground">{membership.email}</TableCell>
      <TableCell>
        {editable && !isSelf ? (
          <Select
            defaultValue={membership.role}
            disabled={pending}
            className="h-8 w-44 text-xs"
            onChange={(e) => {
              const fd = new FormData();
              fd.set("membershipId", membership.id);
              fd.set("role", e.target.value);
              startTransition(() => updateMembershipRoleAction(fd));
            }}
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </Select>
        ) : (
          roleLabel(membership.role)
        )}
      </TableCell>
      {editable && (
        <TableCell className="text-right">
          {!isSelf && (
            <Button
              variant="ghost"
              size="sm"
              className="text-risk"
              disabled={pending}
              onClick={() => {
                const fd = new FormData();
                fd.set("membershipId", membership.id);
                startTransition(() => removeMembershipAction(fd));
              }}
            >
              Remove
            </Button>
          )}
        </TableCell>
      )}
    </TableRow>
  );
}
