"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/lib/context";
import {
  createDraftJournal,
  postJournal,
  getControlAccount,
  nextDocumentNumber,
  reverseJournal,
  LedgerError,
} from "@/lib/ledger";
import { recordAuditEvent } from "@/lib/audit";
import { Decimal, sumDecimals } from "@/lib/money";
import type { ActionState } from "@/lib/actions/settings-actions";
import type { SimpleActionState } from "@/lib/actions/journal-actions";

// ── Vendors ────────────────────────────────────────────────────────────

const vendorSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(160),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().optional(),
  paymentTermsDays: z.coerce.number().min(0).max(365),
  bankDetails: z.string().optional(),
});

export async function createVendorAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireCapability("bill:manage");
  const parsed = vendorSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.vendor.create({
      data: {
        companyId: ctx.company.id,
        currency: ctx.company.baseCurrency,
        ...parsed.data,
        email: parsed.data.email || null,
      },
    });
  } catch {
    return { error: `Vendor code "${parsed.data.code}" already exists.` };
  }
  revalidatePath("/purchases/vendors");
  return { success: "Vendor created." };
}

// ── Bills ──────────────────────────────────────────────────────────────

export type BillLineInput = {
  description: string;
  quantity: string;
  unitPrice: string;
  taxCodeId?: string;
  expenseAccountId: string;
};

export async function createPurchaseBillAction(input: {
  vendorId: string;
  vendorRef?: string;
  date: string;
  dueDate: string;
  memo?: string;
  lines: BillLineInput[];
}): Promise<SimpleActionState & { billId?: string }> {
  const ctx = await requireCapability("bill:manage");

  const lines = input.lines.filter((l) => l.description && Number(l.quantity) > 0 && l.expenseAccountId);
  if (lines.length === 0) return { error: "Add at least one line item." };

  const taxCodes = await prisma.taxCode.findMany({ where: { companyId: ctx.company.id } });
  const taxMap = new Map(taxCodes.map((t) => [t.id, t]));

  const computedLines = lines.map((l) => {
    const amount = new Decimal(l.quantity).times(l.unitPrice);
    const tax = l.taxCodeId ? taxMap.get(l.taxCodeId) : undefined;
    const taxAmount = tax ? amount.times(tax.ratePercent).dividedBy(100) : new Decimal(0);
    return { ...l, amount, taxAmount };
  });

  const subtotal = sumDecimals(computedLines.map((l) => l.amount));
  const taxTotal = sumDecimals(computedLines.map((l) => l.taxAmount));
  const total = subtotal.plus(taxTotal);

  // Duplicate detection: same vendor, amount, date within the last 30 days (BR / control-table requirement).
  const dup = await prisma.purchaseBill.findFirst({
    where: {
      companyId: ctx.company.id,
      vendorId: input.vendorId,
      total,
      status: { not: "VOID" },
      date: {
        gte: new Date(new Date(input.date).getTime() - 30 * 86_400_000),
        lte: new Date(new Date(input.date).getTime() + 30 * 86_400_000),
      },
    },
  });

  try {
    const bill = await prisma.$transaction(async (tx) => {
      const number = await nextDocumentNumber(tx, ctx.company.id, "BILL");
      const created = await tx.purchaseBill.create({
        data: {
          companyId: ctx.company.id,
          vendorId: input.vendorId,
          vendorRef: input.vendorRef,
          number,
          date: new Date(input.date + "T00:00:00Z"),
          dueDate: new Date(input.dueDate + "T00:00:00Z"),
          currency: ctx.company.baseCurrency,
          subtotal,
          taxTotal,
          total,
          amountPaid: 0,
          memo: input.memo,
          status: "DRAFT",
          createdById: ctx.user.id,
          lines: {
            create: computedLines.map((l, idx) => ({
              lineNo: idx + 1,
              description: l.description,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              taxCodeId: l.taxCodeId || null,
              expenseAccountId: l.expenseAccountId,
              amount: l.amount,
              taxAmount: l.taxAmount,
            })),
          },
        },
      });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "bill.create",
        entityType: "PurchaseBill",
        entityId: created.id,
        after: { number, total: total.toString() },
      });
      return created;
    });
    revalidatePath("/purchases/bills");
    return {
      success: dup
        ? `Bill created as draft. Warning: a similar bill (${dup.number}) for this vendor and amount already exists — check for duplicates.`
        : "Bill created as draft.",
      billId: bill.id,
    };
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
}

export async function approvePurchaseBillAction(billId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("bill:manage");
  try {
    await prisma.$transaction(async (tx) => {
      const bill = await tx.purchaseBill.findFirstOrThrow({
        where: { id: billId, companyId: ctx.company.id },
        include: { lines: true },
      });
      if (bill.status !== "DRAFT") throw new LedgerError("Only draft bills can be approved.");

      const apAccount = await getControlAccount(tx, ctx.company.id, "AP");
      const debitByAccount = new Map<string, Decimal>();
      for (const l of bill.lines) {
        debitByAccount.set(
          l.expenseAccountId,
          (debitByAccount.get(l.expenseAccountId) ?? new Decimal(0)).plus(l.amount)
        );
      }
      const taxLines = bill.lines.filter((l) => new Decimal(l.taxAmount).greaterThan(0));
      for (const l of taxLines) {
        const taxCode = await tx.taxCode.findUniqueOrThrow({ where: { id: l.taxCodeId! } });
        debitByAccount.set(
          taxCode.accountId,
          (debitByAccount.get(taxCode.accountId) ?? new Decimal(0)).plus(l.taxAmount)
        );
      }

      const journal = await createDraftJournal(tx, {
        companyId: ctx.company.id,
        date: bill.date,
        memo: `Purchase bill ${bill.number}`,
        source: "PURCHASE_BILL",
        sourceId: bill.id,
        createdById: ctx.user.id,
        lines: [
          ...Array.from(debitByAccount.entries()).map(([accountId, amount]) => ({
            accountId,
            debit: amount,
            credit: new Decimal(0),
            description: bill.number,
          })),
          { accountId: apAccount.id, debit: 0, credit: bill.total, description: bill.number, vendorId: bill.vendorId },
        ],
      });
      await postJournal(tx, journal.id, ctx.user.id, { allowSelfApproval: true });

      await tx.purchaseBill.update({ where: { id: bill.id }, data: { status: "APPROVED", journalId: journal.id } });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "bill.approve",
        entityType: "PurchaseBill",
        entityId: bill.id,
        after: { journalId: journal.id },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/purchases/bills");
  revalidatePath(`/purchases/bills/${billId}`);
  return { success: "Bill approved and posted to the ledger." };
}

export async function voidPurchaseBillAction(billId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("bill:manage");
  try {
    await prisma.$transaction(async (tx) => {
      const bill = await tx.purchaseBill.findFirstOrThrow({ where: { id: billId, companyId: ctx.company.id } });
      if (bill.status === "VOID") throw new LedgerError("Bill is already void.");
      if (new Decimal(bill.amountPaid).greaterThan(0)) {
        throw new LedgerError("Cannot void a bill that has payments applied. Unapply payments first.");
      }
      if (bill.journalId) {
        await reverseJournal(tx, bill.journalId, ctx.user.id, `Void bill ${bill.number}`);
      }
      await tx.purchaseBill.update({ where: { id: bill.id }, data: { status: "VOID" } });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "bill.void",
        entityType: "PurchaseBill",
        entityId: bill.id,
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/purchases/bills");
  revalidatePath(`/purchases/bills/${billId}`);
  return { success: "Bill voided." };
}

// ── Payments ───────────────────────────────────────────────────────────

export async function createPaymentAction(input: {
  vendorId: string;
  financialAccountId: string;
  date: string;
  method: string;
  applications: { billId: string; amount: string }[];
}): Promise<SimpleActionState> {
  const ctx = await requireCapability("bill:manage");
  const applications = input.applications.filter((a) => a.billId && Number(a.amount) > 0);
  if (applications.length === 0) return { error: "Apply the payment to at least one bill." };
  const amount = sumDecimals(applications.map((a) => a.amount));

  try {
    await prisma.$transaction(async (tx) => {
      const apAccount = await getControlAccount(tx, ctx.company.id, "AP");
      const financialAccount = await tx.financialAccount.findFirstOrThrow({
        where: { id: input.financialAccountId, companyId: ctx.company.id },
      });

      for (const app of applications) {
        const bill = await tx.purchaseBill.findFirstOrThrow({ where: { id: app.billId, companyId: ctx.company.id } });
        const outstanding = new Decimal(bill.total).minus(bill.amountPaid);
        if (new Decimal(app.amount).greaterThan(outstanding)) {
          throw new LedgerError(`Applied amount exceeds outstanding balance on bill ${bill.number}.`);
        }
      }

      const number = await nextDocumentNumber(tx, ctx.company.id, "PAYMENT");
      const date = new Date(input.date + "T00:00:00Z");

      const journal = await createDraftJournal(tx, {
        companyId: ctx.company.id,
        date,
        memo: `Payment ${number}`,
        source: "PAYMENT",
        createdById: ctx.user.id,
        lines: [
          { accountId: apAccount.id, debit: amount, credit: 0, description: number, vendorId: input.vendorId },
          { accountId: financialAccount.accountId, debit: 0, credit: amount, description: number },
        ],
      });
      await postJournal(tx, journal.id, ctx.user.id, { allowSelfApproval: true });

      const payment = await tx.payment.create({
        data: {
          companyId: ctx.company.id,
          vendorId: input.vendorId,
          financialAccountId: input.financialAccountId,
          journalId: journal.id,
          number,
          date,
          amount,
          unappliedAmount: 0,
          method: input.method as never,
          createdById: ctx.user.id,
          applications: { create: applications.map((a) => ({ billId: a.billId, amount: a.amount })) },
        },
      });

      for (const app of applications) {
        const bill = await tx.purchaseBill.findFirstOrThrow({ where: { id: app.billId } });
        const newPaid = new Decimal(bill.amountPaid).plus(app.amount);
        const status = newPaid.greaterThanOrEqualTo(bill.total) ? "PAID" : "PARTIALLY_PAID";
        await tx.purchaseBill.update({ where: { id: bill.id }, data: { amountPaid: newPaid, status } });
      }

      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "payment.create",
        entityType: "Payment",
        entityId: payment.id,
        after: { amount: amount.toString() },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/purchases/payments");
  revalidatePath("/purchases/bills");
  return { success: "Payment recorded and applied." };
}
