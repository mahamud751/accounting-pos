"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/lib/context";
import { can } from "@/lib/permissions";
import { createDraftJournal, postJournal, rejectJournal, reverseJournal, LedgerError } from "@/lib/ledger";
import { recordAuditEvent } from "@/lib/audit";

export type SimpleActionState = { error?: string; success?: string };

export type JournalLineInput = {
  accountId: string;
  debit: string;
  credit: string;
  description?: string;
  costCenterId?: string;
};

export async function createManualJournalAction(input: {
  date: string;
  memo?: string;
  lines: JournalLineInput[];
}): Promise<SimpleActionState> {
  const ctx = await requireCapability("journal:create");

  const lines = input.lines
    .filter((l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0))
    .map((l) => ({
      accountId: l.accountId,
      debit: l.debit || "0",
      credit: l.credit || "0",
      description: l.description || undefined,
      costCenterId: l.costCenterId || undefined,
    }));

  try {
    const journal = await prisma.$transaction(async (tx) => {
      const j = await createDraftJournal(tx, {
        companyId: ctx.company.id,
        date: new Date(input.date + "T00:00:00Z"),
        memo: input.memo,
        source: "MANUAL",
        createdById: ctx.user.id,
        lines,
      });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "journal.submit",
        entityType: "Journal",
        entityId: j.id,
        after: { number: j.number, lines: lines.length },
      });
      return j;
    });
    revalidatePath("/accounting/journals");
    return { success: journal.id };
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
}

export async function approveAndPostJournalAction(journalId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("journal:approve");
  try {
    await prisma.$transaction(async (tx) => {
      const j = await postJournal(tx, journalId, ctx.user.id, {
        allowSoftClosed: can(ctx.role, "period:close"),
      });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "journal.post",
        entityType: "Journal",
        entityId: j.id,
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/accounting/journals");
  revalidatePath(`/accounting/journals/${journalId}`);
  return { success: "Journal approved and posted." };
}

export async function rejectJournalAction(journalId: string, reason: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("journal:approve");
  try {
    await prisma.$transaction(async (tx) => {
      const j = await rejectJournal(tx, journalId, reason);
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "journal.reject",
        entityType: "Journal",
        entityId: j.id,
        after: { reason },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/accounting/journals");
  revalidatePath(`/accounting/journals/${journalId}`);
  return { success: "Journal rejected." };
}

export async function reverseJournalAction(journalId: string, reason: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("journal:reverse");
  try {
    await prisma.$transaction(async (tx) => {
      const reversal = await reverseJournal(tx, journalId, ctx.user.id, reason);
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "journal.reverse",
        entityType: "Journal",
        entityId: journalId,
        after: { reversalId: reversal.id, reason },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/accounting/journals");
  revalidatePath(`/accounting/journals/${journalId}`);
  return { success: "Journal reversed." };
}

export async function redirectToJournal(journalId: string) {
  redirect(`/accounting/journals/${journalId}`);
}
