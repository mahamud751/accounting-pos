"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/lib/context";
import { recordAuditEvent } from "@/lib/audit";
import { Decimal } from "@/lib/money";
import { getAccountActivity } from "@/lib/reports";
import type { ActionState } from "@/lib/actions/settings-actions";
import type { SimpleActionState } from "@/lib/actions/journal-actions";

const financialAccountSchema = z.object({
  name: z.string().min(1).max(120),
  type: z.enum(["BANK", "CASH", "MOBILE_MONEY", "CARD"]),
  accountId: z.string().min(1),
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  openingBalance: z.coerce.number().default(0),
});

export async function createFinancialAccountAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("bank:manage");
  const parsed = financialAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await prisma.financialAccount.create({
    data: { companyId: ctx.company.id, currency: ctx.company.baseCurrency, ...parsed.data },
  });
  revalidatePath("/banking/accounts");
  return { success: "Financial account created." };
}

const bankTxSchema = z.object({
  financialAccountId: z.string().min(1),
  date: z.string().min(1),
  description: z.string().min(1),
  counterparty: z.string().optional(),
  amount: z.coerce.number(),
});

export async function addBankTransactionAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("bank:manage");
  const parsed = bankTxSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const account = await prisma.financialAccount.findFirstOrThrow({
    where: { id: parsed.data.financialAccountId, companyId: ctx.company.id },
  });
  await prisma.bankTransaction.create({
    data: {
      financialAccountId: account.id,
      date: new Date(parsed.data.date + "T00:00:00Z"),
      description: parsed.data.description,
      counterparty: parsed.data.counterparty,
      amount: parsed.data.amount,
      importBatch: "manual",
    },
  });
  revalidatePath(`/banking/accounts/${account.id}`);
  return { success: "Statement line added." };
}

export async function matchBankTransactionAction(
  bankTransactionId: string,
  journalLineId: string
): Promise<SimpleActionState> {
  const ctx = await requireCapability("bank:manage");
  const bankTx = await prisma.bankTransaction.findUniqueOrThrow({
    where: { id: bankTransactionId },
    include: { financialAccount: true },
  });
  if (bankTx.financialAccount.companyId !== ctx.company.id) return { error: "Not found." };
  if (bankTx.status !== "UNMATCHED") return { error: "This transaction is already matched." };

  await prisma.bankTransaction.update({
    where: { id: bankTransactionId },
    data: { status: "MATCHED", matchedJournalLineId: journalLineId },
  });
  await recordAuditEvent(prisma, {
    organizationId: ctx.organizationId,
    companyId: ctx.company.id,
    userId: ctx.user.id,
    action: "bank_transaction.match",
    entityType: "BankTransaction",
    entityId: bankTransactionId,
    after: { journalLineId },
  });
  revalidatePath(`/banking/accounts/${bankTx.financialAccountId}`);
  return { success: "Matched." };
}

export async function unmatchBankTransactionAction(bankTransactionId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("bank:manage");
  const bankTx = await prisma.bankTransaction.findUniqueOrThrow({
    where: { id: bankTransactionId },
    include: { financialAccount: true },
  });
  if (bankTx.financialAccount.companyId !== ctx.company.id) return { error: "Not found." };
  if (bankTx.status === "RECONCILED") return { error: "Cannot unmatch a reconciled transaction." };
  await prisma.bankTransaction.update({
    where: { id: bankTransactionId },
    data: { status: "UNMATCHED", matchedJournalLineId: null },
  });
  revalidatePath(`/banking/accounts/${bankTx.financialAccountId}`);
  return { success: "Unmatched." };
}

const startReconciliationSchema = z.object({
  financialAccountId: z.string().min(1),
  periodEnd: z.string().min(1),
  statementBalance: z.coerce.number(),
});

export async function startReconciliationAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await requireCapability("bank:manage");
  const parsed = startReconciliationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const account = await prisma.financialAccount.findFirstOrThrow({
    where: { id: parsed.data.financialAccountId, companyId: ctx.company.id },
  });
  const periodEnd = new Date(parsed.data.periodEnd + "T00:00:00Z");
  const activity = await getAccountActivity(ctx.company.id, { to: periodEnd });
  const bookBalance = activity.find((a) => a.accountId === account.accountId)?.balance ?? new Decimal(0);

  const reconciliation = await prisma.reconciliation.create({
    data: {
      companyId: ctx.company.id,
      financialAccountId: account.id,
      periodEnd,
      statementBalance: parsed.data.statementBalance,
      bookBalance,
      status: "IN_PROGRESS",
    },
  });
  revalidatePath(`/banking/accounts/${account.id}`);
  return { success: reconciliation.id };
}

export async function completeReconciliationAction(reconciliationId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("bank:manage");
  const reconciliation = await prisma.reconciliation.findFirstOrThrow({
    where: { id: reconciliationId, companyId: ctx.company.id },
    include: { financialAccount: true },
  });
  if (reconciliation.status === "COMPLETED") return { error: "Already completed." };

  await prisma.$transaction(async (tx) => {
    await tx.bankTransaction.updateMany({
      where: {
        financialAccountId: reconciliation.financialAccountId,
        status: "MATCHED",
        date: { lte: reconciliation.periodEnd },
      },
      data: { status: "RECONCILED", reconciliationId: reconciliation.id },
    });
    await tx.reconciliation.update({
      where: { id: reconciliation.id },
      data: { status: "COMPLETED", completedById: ctx.user.id, completedAt: new Date() },
    });
    await recordAuditEvent(tx, {
      organizationId: ctx.organizationId,
      companyId: ctx.company.id,
      userId: ctx.user.id,
      action: "reconciliation.complete",
      entityType: "Reconciliation",
      entityId: reconciliation.id,
    });
  });
  revalidatePath(`/banking/accounts/${reconciliation.financialAccountId}`);
  return { success: "Reconciliation completed." };
}
