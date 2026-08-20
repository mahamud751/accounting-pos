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

// ── Customers ──────────────────────────────────────────────────────────

const customerSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(160),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  billingAddress: z.string().optional(),
  paymentTermsDays: z.coerce.number().min(0).max(365),
});

export async function createCustomerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireCapability("invoice:manage");
  const parsed = customerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.customer.create({
      data: {
        companyId: ctx.company.id,
        currency: ctx.company.baseCurrency,
        ...parsed.data,
        email: parsed.data.email || null,
      },
    });
  } catch {
    return { error: `Customer code "${parsed.data.code}" already exists.` };
  }
  revalidatePath("/sales/customers");
  return { success: "Customer created." };
}

// ── Invoices ───────────────────────────────────────────────────────────

export type InvoiceLineInput = {
  description: string;
  quantity: string;
  unitPrice: string;
  taxCodeId?: string;
  revenueAccountId: string;
};

export async function createSalesInvoiceAction(input: {
  customerId: string;
  date: string;
  dueDate: string;
  memo?: string;
  lines: InvoiceLineInput[];
}): Promise<SimpleActionState & { invoiceId?: string }> {
  const ctx = await requireCapability("invoice:manage");

  const lines = input.lines.filter((l) => l.description && Number(l.quantity) > 0 && l.revenueAccountId);
  if (lines.length === 0) return { error: "Add at least one line item." };

  const taxCodes = await prisma.taxCode.findMany({ where: { companyId: ctx.company.id } });
  const taxMap = new Map(taxCodes.map((t) => [t.id, t]));

  const computedLines = lines.map((l) => {
    const amount = new Decimal(l.quantity).times(l.unitPrice);
    const tax = l.taxCodeId ? taxMap.get(l.taxCodeId) : undefined;
    const taxAmount = tax ? amount.times(tax.ratePercent).dividedBy(100) : new Decimal(0);
    return { ...l, amount, taxAmount, taxAccountId: tax?.accountId };
  });

  const subtotal = sumDecimals(computedLines.map((l) => l.amount));
  const taxTotal = sumDecimals(computedLines.map((l) => l.taxAmount));
  const total = subtotal.plus(taxTotal);

  try {
    const invoice = await prisma.$transaction(async (tx) => {
      const number = await nextDocumentNumber(tx, ctx.company.id, "INVOICE");
      const created = await tx.salesInvoice.create({
        data: {
          companyId: ctx.company.id,
          customerId: input.customerId,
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
              revenueAccountId: l.revenueAccountId,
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
        action: "invoice.create",
        entityType: "SalesInvoice",
        entityId: created.id,
        after: { number, total: total.toString() },
      });
      return created;
    });
    revalidatePath("/sales/invoices");
    return { success: "Invoice created as draft.", invoiceId: invoice.id };
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
}

export async function issueSalesInvoiceAction(invoiceId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("invoice:manage");
  try {
    await prisma.$transaction(async (tx) => {
      const invoice = await tx.salesInvoice.findFirstOrThrow({
        where: { id: invoiceId, companyId: ctx.company.id },
        include: { lines: true },
      });
      if (invoice.status !== "DRAFT") throw new LedgerError("Only draft invoices can be issued.");

      const arAccount = await getControlAccount(tx, ctx.company.id, "AR");
      const creditByAccount = new Map<string, Decimal>();
      for (const l of invoice.lines) {
        creditByAccount.set(
          l.revenueAccountId,
          (creditByAccount.get(l.revenueAccountId) ?? new Decimal(0)).plus(l.amount)
        );
      }
      const taxLines = invoice.lines.filter((l) => new Decimal(l.taxAmount).greaterThan(0));
      for (const l of taxLines) {
        const taxCode = await tx.taxCode.findUniqueOrThrow({ where: { id: l.taxCodeId! } });
        creditByAccount.set(
          taxCode.accountId,
          (creditByAccount.get(taxCode.accountId) ?? new Decimal(0)).plus(l.taxAmount)
        );
      }

      const journal = await createDraftJournal(tx, {
        companyId: ctx.company.id,
        date: invoice.date,
        memo: `Sales invoice ${invoice.number}`,
        source: "SALES_INVOICE",
        sourceId: invoice.id,
        createdById: ctx.user.id,
        lines: [
          { accountId: arAccount.id, debit: invoice.total, credit: 0, description: invoice.number, customerId: invoice.customerId },
          ...Array.from(creditByAccount.entries()).map(([accountId, amount]) => ({
            accountId,
            debit: new Decimal(0),
            credit: amount,
            description: invoice.number,
          })),
        ],
      });
      await postJournal(tx, journal.id, ctx.user.id, { allowSelfApproval: true });

      await tx.salesInvoice.update({
        where: { id: invoice.id },
        data: { status: "ISSUED", journalId: journal.id },
      });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "invoice.issue",
        entityType: "SalesInvoice",
        entityId: invoice.id,
        after: { journalId: journal.id },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/sales/invoices");
  revalidatePath(`/sales/invoices/${invoiceId}`);
  return { success: "Invoice issued and posted to the ledger." };
}

export async function voidSalesInvoiceAction(invoiceId: string): Promise<SimpleActionState> {
  const ctx = await requireCapability("invoice:manage");
  try {
    await prisma.$transaction(async (tx) => {
      const invoice = await tx.salesInvoice.findFirstOrThrow({ where: { id: invoiceId, companyId: ctx.company.id } });
      if (invoice.status === "VOID") throw new LedgerError("Invoice is already void.");
      if (new Decimal(invoice.amountPaid).greaterThan(0)) {
        throw new LedgerError("Cannot void an invoice that has receipts applied. Unapply payments first.");
      }
      if (invoice.journalId) {
        await reverseJournal(tx, invoice.journalId, ctx.user.id, `Void invoice ${invoice.number}`);
      }
      await tx.salesInvoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "invoice.void",
        entityType: "SalesInvoice",
        entityId: invoice.id,
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/sales/invoices");
  revalidatePath(`/sales/invoices/${invoiceId}`);
  return { success: "Invoice voided." };
}

// ── Receipts ───────────────────────────────────────────────────────────

export async function createReceiptAction(input: {
  customerId: string;
  financialAccountId: string;
  date: string;
  method: string;
  applications: { invoiceId: string; amount: string }[];
}): Promise<SimpleActionState> {
  const ctx = await requireCapability("invoice:manage");
  const applications = input.applications.filter((a) => a.invoiceId && Number(a.amount) > 0);
  if (applications.length === 0) return { error: "Apply the receipt to at least one invoice." };
  const amount = sumDecimals(applications.map((a) => a.amount));

  try {
    await prisma.$transaction(async (tx) => {
      const arAccount = await getControlAccount(tx, ctx.company.id, "AR");
      const financialAccount = await tx.financialAccount.findFirstOrThrow({
        where: { id: input.financialAccountId, companyId: ctx.company.id },
      });

      for (const app of applications) {
        const invoice = await tx.salesInvoice.findFirstOrThrow({ where: { id: app.invoiceId, companyId: ctx.company.id } });
        const outstanding = new Decimal(invoice.total).minus(invoice.amountPaid);
        if (new Decimal(app.amount).greaterThan(outstanding)) {
          throw new LedgerError(`Applied amount exceeds outstanding balance on invoice ${invoice.number}.`);
        }
      }

      const number = await nextDocumentNumber(tx, ctx.company.id, "RECEIPT");
      const date = new Date(input.date + "T00:00:00Z");

      const journal = await createDraftJournal(tx, {
        companyId: ctx.company.id,
        date,
        memo: `Receipt ${number}`,
        source: "RECEIPT",
        createdById: ctx.user.id,
        lines: [
          { accountId: financialAccount.accountId, debit: amount, credit: 0, description: number },
          { accountId: arAccount.id, debit: 0, credit: amount, description: number, customerId: input.customerId },
        ],
      });
      await postJournal(tx, journal.id, ctx.user.id, { allowSelfApproval: true });

      const receipt = await tx.receipt.create({
        data: {
          companyId: ctx.company.id,
          customerId: input.customerId,
          financialAccountId: input.financialAccountId,
          journalId: journal.id,
          number,
          date,
          amount,
          unappliedAmount: 0,
          method: input.method as never,
          createdById: ctx.user.id,
          applications: { create: applications.map((a) => ({ invoiceId: a.invoiceId, amount: a.amount })) },
        },
      });

      for (const app of applications) {
        const invoice = await tx.salesInvoice.findFirstOrThrow({ where: { id: app.invoiceId } });
        const newPaid = new Decimal(invoice.amountPaid).plus(app.amount);
        const status = newPaid.greaterThanOrEqualTo(invoice.total) ? "PAID" : "PARTIALLY_PAID";
        await tx.salesInvoice.update({ where: { id: invoice.id }, data: { amountPaid: newPaid, status } });
      }

      await recordAuditEvent(tx, {
        organizationId: ctx.organizationId,
        companyId: ctx.company.id,
        userId: ctx.user.id,
        action: "receipt.create",
        entityType: "Receipt",
        entityId: receipt.id,
        after: { amount: amount.toString() },
      });
    });
  } catch (err) {
    if (err instanceof LedgerError) return { error: err.message };
    throw err;
  }
  revalidatePath("/sales/receipts");
  revalidatePath("/sales/invoices");
  return { success: "Receipt recorded and applied." };
}
