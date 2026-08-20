import type { Role } from "@prisma/client";

export type Capability =
  | "journal:create"
  | "journal:approve"
  | "journal:reverse"
  | "invoice:manage"
  | "bill:manage"
  | "bank:manage"
  | "settings:manage"
  | "period:close"
  | "users:manage";

const ALL: Capability[] = [
  "journal:create",
  "journal:approve",
  "journal:reverse",
  "invoice:manage",
  "bill:manage",
  "bank:manage",
  "settings:manage",
  "period:close",
  "users:manage",
];

const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  OWNER: ALL,
  CFO: ALL,
  ACCOUNTANT: [
    "journal:create",
    "journal:approve",
    "journal:reverse",
    "invoice:manage",
    "bill:manage",
    "bank:manage",
    "settings:manage",
  ],
  BOOKKEEPER: ["journal:create", "invoice:manage", "bill:manage"],
  AR_OFFICER: ["invoice:manage"],
  AP_OFFICER: ["bill:manage"],
  TREASURER: ["bank:manage"],
  AUDITOR: [],
  EMPLOYEE: [],
};

export function can(role: Role, capability: Capability): boolean {
  return ROLE_CAPABILITIES[role]?.includes(capability) ?? false;
}

export function roleLabel(role: Role): string {
  const labels: Record<Role, string> = {
    OWNER: "Organization Owner",
    CFO: "CFO / Finance Head",
    ACCOUNTANT: "Accountant",
    BOOKKEEPER: "Bookkeeper",
    AR_OFFICER: "AR Officer",
    AP_OFFICER: "AP Officer",
    TREASURER: "Treasurer",
    AUDITOR: "Auditor",
    EMPLOYEE: "Employee",
  };
  return labels[role];
}
