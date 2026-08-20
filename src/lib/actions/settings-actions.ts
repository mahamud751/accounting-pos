"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuthContext, requireCapability } from "@/lib/context";
import { recordAuditEvent } from "@/lib/audit";
import { hashPassword } from "@/lib/auth";
import type { AccountType, DocType, NormalBalance, Role } from "@prisma/client";

export type ActionState = { error?: string; success?: string };

function defaultNormalBalance(type: AccountType): NormalBalance {
  return type === "ASSET" || type === "EXPENSE" ? "DEBIT" : "CREDIT";
}

// ── Chart of Accounts ──────────────────────────────────────────────────

const accountSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(120),
  type: z.enum(["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"]),
  subtype: z.string().optional(),
  parentId: z.string().optional(),
  controlType: z.enum(["NONE", "AR", "AP", "BANK"]).optional(),
});

export async function createAccountAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("settings:manage");
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { code, name, type, subtype, parentId, controlType } = parsed.data;

  try {
    const account = await prisma.account.create({
      data: {
        companyId: ctx.company.id,
        code,
        name,
        type,
        subtype: subtype || null,
        normalBalance: defaultNormalBalance(type),
        parentId: parentId || null,
        isControlAccount: !!controlType && controlType !== "NONE",
        controlType: controlType && controlType !== "NONE" ? controlType : null,
      },
    });
    await recordAuditEvent(prisma, {
      organizationId: ctx.organizationId,
      companyId: ctx.company.id,
      userId: ctx.user.id,
      action: "account.create",
      entityType: "Account",
      entityId: account.id,
      after: { code, name, type },
    });
  } catch {
    return { error: `An account with code "${code}" already exists.` };
  }
  revalidatePath("/accounting/chart-of-accounts");
  return { success: "Account created." };
}

export async function toggleAccountActiveAction(accountId: string, active: boolean) {
  const ctx = await requireCapability("settings:manage");
  const account = await prisma.account.update({
    where: { id: accountId, companyId: ctx.company.id },
    data: { active },
  });
  await recordAuditEvent(prisma, {
    organizationId: ctx.organizationId,
    companyId: ctx.company.id,
    userId: ctx.user.id,
    action: active ? "account.activate" : "account.deactivate",
    entityType: "Account",
    entityId: account.id,
  });
  revalidatePath("/accounting/chart-of-accounts");
}

// ── Cost Centers ───────────────────────────────────────────────────────

const costCenterSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(120),
});

export async function createCostCenterAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("settings:manage");
  const parsed = costCenterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.costCenter.create({
      data: { companyId: ctx.company.id, ...parsed.data },
    });
  } catch {
    return { error: `Cost center "${parsed.data.code}" already exists.` };
  }
  revalidatePath("/settings/cost-centers");
  return { success: "Cost center created." };
}

// ── Tax Codes ──────────────────────────────────────────────────────────

const taxCodeSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(120),
  ratePercent: z.coerce.number().min(0).max(100),
  appliesTo: z.enum(["SALES", "PURCHASE", "BOTH"]),
  accountId: z.string().min(1),
});

export async function createTaxCodeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("settings:manage");
  const parsed = taxCodeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.taxCode.create({
      data: { companyId: ctx.company.id, ...parsed.data, ratePercent: parsed.data.ratePercent },
    });
  } catch {
    return { error: `Tax code "${parsed.data.code}" already exists.` };
  }
  revalidatePath("/settings/tax-codes");
  return { success: "Tax code created." };
}

// ── Document Sequences ─────────────────────────────────────────────────

const sequenceSchema = z.object({
  id: z.string().min(1),
  prefix: z.string().min(1).max(20),
  padding: z.coerce.number().min(1).max(10),
});

export async function updateSequenceAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("settings:manage");
  const parsed = sequenceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await prisma.documentSequence.update({
    where: { id: parsed.data.id, companyId: ctx.company.id },
    data: { prefix: parsed.data.prefix, padding: parsed.data.padding },
  });
  revalidatePath("/settings/sequences");
  return { success: "Sequence updated." };
}

export async function ensureSequencesExist(companyId: string) {
  const docTypes: DocType[] = ["JOURNAL", "INVOICE", "BILL", "RECEIPT", "PAYMENT", "CREDIT_NOTE"];
  const prefixes: Record<DocType, string> = {
    JOURNAL: "JNL-",
    INVOICE: "INV-",
    BILL: "BILL-",
    RECEIPT: "RCT-",
    PAYMENT: "PAY-",
    CREDIT_NOTE: "CN-",
  };
  for (const docType of docTypes) {
    await prisma.documentSequence.upsert({
      where: { companyId_docType: { companyId, docType } },
      update: {},
      create: { companyId, docType, prefix: prefixes[docType], nextValue: 1, padding: 5 },
    });
  }
}

// ── Fiscal Years & Periods ────────────────────────────────────────────

const fiscalYearSchema = z.object({
  name: z.string().min(1).max(40),
  startDate: z.string().min(1),
});

export async function createFiscalYearWithMonthlyPeriodsAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("period:close");
  const parsed = fiscalYearSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const start = new Date(parsed.data.startDate + "T00:00:00Z");
  const end = new Date(Date.UTC(start.getUTCFullYear() + 1, start.getUTCMonth(), start.getUTCDate() - 1));

  try {
    await prisma.$transaction(async (tx) => {
      const fy = await tx.fiscalYear.create({
        data: { companyId: ctx.company.id, name: parsed.data.name, startDate: start, endDate: end },
      });
      for (let i = 0; i < 12; i++) {
        const periodStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
        const periodEnd = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i + 1, 0));
        await tx.accountingPeriod.create({
          data: {
            fiscalYearId: fy.id,
            companyId: ctx.company.id,
            name: periodStart.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
            startDate: periodStart,
            endDate: periodEnd,
          },
        });
      }
    });
  } catch {
    return { error: "A fiscal year with that name already exists." };
  }
  revalidatePath("/accounting/periods");
  return { success: "Fiscal year created with 12 monthly periods." };
}

const periodStatusSchema = z.object({
  periodId: z.string().min(1),
  status: z.enum(["OPEN", "SOFT_CLOSED", "HARD_CLOSED"]),
});

export async function updatePeriodStatusAction(formData: FormData) {
  const ctx = await requireCapability("period:close");
  const parsed = periodStatusSchema.parse(Object.fromEntries(formData));
  const period = await prisma.accountingPeriod.update({
    where: { id: parsed.periodId, companyId: ctx.company.id },
    data: { status: parsed.status },
  });
  await recordAuditEvent(prisma, {
    organizationId: ctx.organizationId,
    companyId: ctx.company.id,
    userId: ctx.user.id,
    action: `period.status.${parsed.status.toLowerCase()}`,
    entityType: "AccountingPeriod",
    entityId: period.id,
    after: { status: parsed.status },
  });
  revalidatePath("/accounting/periods");
}

// ── Users & Memberships ───────────────────────────────────────────────

const inviteUserSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum([
    "OWNER",
    "CFO",
    "ACCOUNTANT",
    "BOOKKEEPER",
    "AR_OFFICER",
    "AP_OFFICER",
    "TREASURER",
    "AUDITOR",
    "EMPLOYEE",
  ]),
});

export async function inviteUserAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("users:manage");
  const parsed = inviteUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });

  try {
    if (existing) {
      await prisma.membership.create({
        data: { organizationId: ctx.organizationId, userId: existing.id, role: parsed.data.role as Role },
      });
    } else {
      const passwordHash = await hashPassword(parsed.data.password);
      await prisma.user.create({
        data: {
          name: parsed.data.name,
          email,
          passwordHash,
          memberships: {
            create: { organizationId: ctx.organizationId, role: parsed.data.role as Role },
          },
        },
      });
    }
  } catch {
    return { error: "That user is already a member of this organization." };
  }
  revalidatePath("/settings/users");
  return { success: "User added." };
}

export async function updateMembershipRoleAction(formData: FormData) {
  const ctx = await requireCapability("users:manage");
  const membershipId = String(formData.get("membershipId"));
  const role = String(formData.get("role")) as Role;
  await prisma.membership.update({
    where: { id: membershipId, organizationId: ctx.organizationId },
    data: { role },
  });
  revalidatePath("/settings/users");
}

export async function removeMembershipAction(formData: FormData) {
  const ctx = await requireCapability("users:manage");
  const membershipId = String(formData.get("membershipId"));
  const membership = await prisma.membership.findUniqueOrThrow({ where: { id: membershipId } });
  if (membership.userId === ctx.user.id) {
    throw new Error("You cannot remove your own membership.");
  }
  await prisma.membership.delete({ where: { id: membershipId, organizationId: ctx.organizationId } });
  revalidatePath("/settings/users");
}

// ── Company ────────────────────────────────────────────────────────────

const companySchema = z.object({
  name: z.string().min(1).max(120),
  baseCurrency: z.string().min(3).max(3),
  locale: z.string().min(2),
  timezone: z.string().min(2),
});

export async function updateCompanyAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("settings:manage");
  const parsed = companySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await prisma.company.update({
    where: { id: ctx.company.id },
    data: parsed.data,
  });
  revalidatePath("/settings/company");
  return { success: "Company settings saved." };
}

export async function getCurrentContext() {
  return requireAuthContext();
}
