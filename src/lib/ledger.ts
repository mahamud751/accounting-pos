import type { DocType, JournalSource, Prisma, PrismaClient } from "@prisma/client";
import { Decimal, sumDecimals } from "@/lib/money";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export class LedgerError extends Error {}

/**
 * Atomically reserves the next document number for a company + doc type.
 * Relies on the row-level lock Postgres takes for the duration of the
 * enclosing transaction when the sequence row is updated.
 */
export async function nextDocumentNumber(
  tx: Tx,
  companyId: string,
  docType: DocType
): Promise<string> {
  const seq = await tx.documentSequence.findUnique({
    where: { companyId_docType: { companyId, docType } },
  });
  if (!seq) {
    throw new LedgerError(`No document sequence configured for ${docType}. Configure it in Settings.`);
  }
  const updated = await tx.documentSequence.update({
    where: { id: seq.id },
    data: { nextValue: { increment: 1 } },
  });
  const value = updated.nextValue - 1;
  return `${seq.prefix}${String(value).padStart(seq.padding, "0")}`;
}

/** Looks up the single designated control account of a given type (AR / AP / BANK) for a company. */
export async function getControlAccount(tx: Tx, companyId: string, controlType: "AR" | "AP" | "BANK") {
  const account = await tx.account.findFirst({ where: { companyId, controlType, active: true } });
  if (!account) {
    throw new LedgerError(
      `No active ${controlType} control account is configured. Mark one account as a ${controlType} control account in Chart of Accounts.`
    );
  }
  return account;
}

export async function findPeriodForDate(tx: Tx, companyId: string, date: Date) {
  const period = await tx.accountingPeriod.findFirst({
    where: {
      companyId,
      startDate: { lte: date },
      endDate: { gte: date },
    },
  });
  if (!period) {
    throw new LedgerError(
      "No accounting period is configured to cover this date. Configure fiscal years in Settings."
    );
  }
  return period;
}

export type DraftLineInput = {
  accountId: string;
  debit: Prisma.Decimal.Value;
  credit: Prisma.Decimal.Value;
  description?: string;
  costCenterId?: string | null;
  customerId?: string | null;
  vendorId?: string | null;
};

export type CreateJournalInput = {
  companyId: string;
  date: Date;
  memo?: string;
  source: JournalSource;
  sourceId?: string;
  createdById: string;
  lines: DraftLineInput[];
};

function assertBalanced(lines: DraftLineInput[]) {
  if (lines.length < 2) {
    throw new LedgerError("A journal must contain at least two lines.");
  }
  const totalDebit = sumDecimals(lines.map((l) => l.debit));
  const totalCredit = sumDecimals(lines.map((l) => l.credit));
  if (!totalDebit.equals(totalCredit)) {
    throw new LedgerError(
      `Journal is not balanced: debits ${totalDebit.toFixed(2)} ≠ credits ${totalCredit.toFixed(2)}.`
    );
  }
  if (totalDebit.equals(0)) {
    throw new LedgerError("Journal total cannot be zero.");
  }
  for (const line of lines) {
    const d = new Decimal(line.debit);
    const c = new Decimal(line.credit);
    if (d.greaterThan(0) && c.greaterThan(0)) {
      throw new LedgerError("A journal line cannot have both a debit and a credit amount.");
    }
    if (d.lessThan(0) || c.lessThan(0)) {
      throw new LedgerError("Journal line amounts cannot be negative.");
    }
  }
}

/** Creates a balanced DRAFT journal with a reserved document number. Does not post it. */
export async function createDraftJournal(tx: Tx, input: CreateJournalInput) {
  assertBalanced(input.lines);
  const period = await findPeriodForDate(tx, input.companyId, input.date);
  const number = await nextDocumentNumber(tx, input.companyId, "JOURNAL");

  return tx.journal.create({
    data: {
      companyId: input.companyId,
      periodId: period.id,
      number,
      date: input.date,
      memo: input.memo,
      source: input.source,
      sourceId: input.sourceId,
      createdById: input.createdById,
      status: "SUBMITTED",
      submittedAt: new Date(),
      lines: {
        create: input.lines.map((line, idx) => ({
          lineNo: idx + 1,
          accountId: line.accountId,
          debit: line.debit,
          credit: line.credit,
          description: line.description,
          costCenterId: line.costCenterId ?? undefined,
          customerId: line.customerId ?? undefined,
          vendorId: line.vendorId ?? undefined,
        })),
      },
    },
    include: { lines: true },
  });
}

/**
 * Posts a SUBMITTED journal: revalidates balance + period status, then locks
 * it as POSTED. Enforces maker-checker (approver cannot equal submitter)
 * unless `allowSelfApproval` is explicitly passed (used for system-generated
 * postings such as invoice/bill/receipt/payment journals and reversals,
 * which are posted atomically at creation time by the same process).
 */
export async function postJournal(
  tx: Tx,
  journalId: string,
  approverId: string,
  opts: { allowSelfApproval?: boolean; allowSoftClosed?: boolean } = {}
) {
  const journal = await tx.journal.findUniqueOrThrow({
    where: { id: journalId },
    include: { lines: true, period: true },
  });

  if (journal.status !== "SUBMITTED") {
    throw new LedgerError(`Only submitted journals can be posted (current status: ${journal.status}).`);
  }
  if (!opts.allowSelfApproval && journal.createdById === approverId) {
    throw new LedgerError("Maker-checker: the submitter cannot also approve and post this journal.");
  }
  if (journal.period.status === "HARD_CLOSED") {
    throw new LedgerError("This accounting period is hard-closed. Reopen it before posting.");
  }
  if (journal.period.status === "SOFT_CLOSED" && !opts.allowSoftClosed) {
    throw new LedgerError("This accounting period is soft-closed. An elevated approval is required.");
  }

  assertBalanced(
    journal.lines.map((l) => ({ accountId: l.accountId, debit: l.debit, credit: l.credit }))
  );

  return tx.journal.update({
    where: { id: journalId },
    data: {
      status: "POSTED",
      approvedById: approverId,
      approvedAt: new Date(),
      postedById: approverId,
      postedAt: new Date(),
    },
  });
}

export async function rejectJournal(tx: Tx, journalId: string, reason: string) {
  const journal = await tx.journal.findUniqueOrThrow({ where: { id: journalId } });
  if (journal.status !== "SUBMITTED") {
    throw new LedgerError("Only submitted journals can be rejected.");
  }
  return tx.journal.update({
    where: { id: journalId },
    data: { status: "REJECTED", rejectedReason: reason },
  });
}

/** Reverses a POSTED journal by creating and immediately posting a mirror-image journal. */
export async function reverseJournal(
  tx: Tx,
  journalId: string,
  userId: string,
  reason: string
) {
  const original = await tx.journal.findUniqueOrThrow({
    where: { id: journalId },
    include: { lines: true },
  });
  if (original.status !== "POSTED") {
    throw new LedgerError("Only posted journals can be reversed.");
  }

  const today = new Date();
  const period = await findPeriodForDate(tx, original.companyId, today).catch(() =>
    findPeriodForDate(tx, original.companyId, original.date)
  );
  const number = await nextDocumentNumber(tx, original.companyId, "JOURNAL");

  const reversal = await tx.journal.create({
    data: {
      companyId: original.companyId,
      periodId: period.id,
      number,
      date: today,
      memo: `Reversal of ${original.number}: ${reason}`,
      source: "REVERSAL",
      sourceId: original.id,
      reversalOfId: original.id,
      createdById: userId,
      status: "SUBMITTED",
      submittedAt: today,
      lines: {
        create: original.lines.map((line, idx) => ({
          lineNo: idx + 1,
          accountId: line.accountId,
          debit: line.credit,
          credit: line.debit,
          description: line.description,
          costCenterId: line.costCenterId,
          customerId: line.customerId,
          vendorId: line.vendorId,
        })),
      },
    },
  });

  await postJournal(tx, reversal.id, userId, { allowSelfApproval: true });
  await tx.journal.update({ where: { id: original.id }, data: { status: "REVERSED" } });

  return reversal;
}
