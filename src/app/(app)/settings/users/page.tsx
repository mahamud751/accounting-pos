import { prisma } from "@/lib/prisma";
import { requireAuthContext } from "@/lib/context";
import { can, roleLabel } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus } from "lucide-react";
import { FormDialog } from "@/components/finance/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { inviteUserAction } from "@/lib/actions/settings-actions";
import { MembershipRow } from "./membership-row";

const ROLES = [
  "OWNER",
  "CFO",
  "ACCOUNTANT",
  "BOOKKEEPER",
  "AR_OFFICER",
  "AP_OFFICER",
  "TREASURER",
  "AUDITOR",
  "EMPLOYEE",
] as const;

export default async function UsersPage() {
  const ctx = await requireAuthContext();
  const memberships = await prisma.membership.findMany({
    where: { organizationId: ctx.organizationId },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });
  const manage = can(ctx.role, "users:manage");

  return (
    <div>
      <PageHeader
        title="Users & Roles"
        description="Role determines what a member can view, create, approve and post across this organization."
        actions={
          manage ? (
            <FormDialog
              triggerLabel="Add user"
              title="Add user"
              description="If the email already has an account, they'll be added to this organization with the chosen role."
              action={inviteUserAction}
              icon={<UserPlus className="h-5 w-5" />}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Temporary password</Label>
                <Input id="password" name="password" type="password" minLength={8} required />
                <p className="text-xs text-muted-foreground">Only used if this is a brand-new user.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="role">Role</Label>
                <Select id="role" name="role" defaultValue="BOOKKEEPER">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(r)}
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
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                {manage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {memberships.map((m) => (
                <MembershipRow
                  key={m.id}
                  membership={{ id: m.id, role: m.role, name: m.user.name, email: m.user.email }}
                  editable={manage}
                  isSelf={m.userId === ctx.user.id}
                  roles={ROLES}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
