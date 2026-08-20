import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { createDraftJournal, postJournal, nextDocumentNumber, type DraftLineInput } from "@/lib/ledger";
import { getAccountActivity } from "@/lib/reports";
import { Decimal } from "@/lib/money";
import type { Role } from "@prisma/client";

const ORG_SLUG = "demo-holdings";

async function postAndPost(
  companyId: string,
  date: Date,
  memo: string,
  source: "MANUAL" | "OPENING" | "SALES_INVOICE" | "RECEIPT" | "PURCHASE_BILL" | "PAYMENT" | "ADJUSTMENT",
  userId: string,
  lines: DraftLineInput[]
) {
  return prisma.$transaction(async (tx) => {
    const journal = await createDraftJournal(tx, {
      companyId,
      date,
      memo,
      source,
      createdById: userId,
      lines,
    });
    await postJournal(tx, journal.id, userId, { allowSelfApproval: true, allowSoftClosed: true });
    return journal.id;
  });
}

function addDays(base: Date, days: number) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function main() {
  console.log("Wiping existing demo data (if any)…");
  const existingOrg = await prisma.organization.findUnique({ where: { slug: ORG_SLUG } });
  if (existingOrg) {
    await prisma.organization.delete({ where: { id: existingOrg.id } });
  }
  await prisma.user.deleteMany({ where: { email: { endsWith: "@financeos.dev" } } });

  console.log("Creating organization & company…");
  const org = await prisma.organization.create({
    data: { name: "Demo Holdings", slug: ORG_SLUG },
  });
  const company = await prisma.company.create({
    data: {
      organizationId: org.id,
      name: "Demo Trading Co.",
      code: "DEMO",
      baseCurrency: "USD",
      locale: "en-US",
      timezone: "UTC",
      fiscalYearStartMonth: 1,
    },
  });

  console.log("Creating users & memberships…");
  const userSeeds: { name: string; email: string; role: Role }[] = [
    { name: "Olivia Owner", email: "owner@financeos.dev", role: "OWNER" },
    { name: "Carlos Finance", email: "cfo@financeos.dev", role: "CFO" },
    { name: "Amara Accountant", email: "accountant@financeos.dev", role: "ACCOUNTANT" },
    { name: "Ben Bookkeeper", email: "bookkeeper@financeos.dev", role: "BOOKKEEPER" },
    { name: "Rina Receivables", email: "ar@financeos.dev", role: "AR_OFFICER" },
    { name: "Paul Payables", email: "ap@financeos.dev", role: "AP_OFFICER" },
    { name: "Tara Treasurer", email: "treasurer@financeos.dev", role: "TREASURER" },
    { name: "Audrey Auditor", email: "auditor@financeos.dev", role: "AUDITOR" },
  ];
  const passwordHash = await hashPassword("password123");
  const users: Record<string, { id: string }> = {};
  for (const u of userSeeds) {
    const user = await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        passwordHash,
        memberships: { create: { organizationId: org.id, role: u.role } },
      },
    });
    users[u.role] = user;
  }
  const owner = users.OWNER.id;
  const accountant = users.ACCOUNTANT.id;
  const bookkeeper = users.BOOKKEEPER.id;
  const arOfficer = users.AR_OFFICER.id;
  const apOfficer = users.AP_OFFICER.id;

  console.log("Creating document sequences…");
  const seqDefs: { docType: "JOURNAL" | "INVOICE" | "BILL" | "RECEIPT" | "PAYMENT" | "CREDIT_NOTE"; prefix: string }[] = [
    { docType: "JOURNAL", prefix: "JNL-" },
    { docType: "INVOICE", prefix: "INV-" },
    { docType: "BILL", prefix: "BILL-" },
    { docType: "RECEIPT", prefix: "RCT-" },
    { docType: "PAYMENT", prefix: "PAY-" },
    { docType: "CREDIT_NOTE", prefix: "CN-" },
  ];
  for (const s of seqDefs) {
    await prisma.documentSequence.create({
      data: { companyId: company.id, docType: s.docType, prefix: s.prefix, nextValue: 1, padding: 5 },
    });
  }

  console.log("Creating fiscal year & periods…");
  const fy = await prisma.fiscalYear.create({
    data: {
      companyId: company.id,
      name: "FY2026",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
    },
  });
  const periods: Awaited<ReturnType<typeof prisma.accountingPeriod.create>>[] = [];
  for (let m = 0; m < 12; m++) {
    const start = new Date(Date.UTC(2026, m, 1));
    const end = new Date(Date.UTC(2026, m + 1, 0));
    const period = await prisma.accountingPeriod.create({
      data: {
        fiscalYearId: fy.id,
        companyId: company.id,
        name: start.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
        startDate: start,
        endDate: end,
        status: m < 6 ? "SOFT_CLOSED" : "OPEN", // Jan–Jun soft-closed, Jul–Dec open
      },
    });
    periods.push(period);
  }

  console.log("Creating chart of accounts…");
  type AccSeed = {
    code: string;
    name: string;
    type: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
    subtype?: string;
    normalBalance?: "DEBIT" | "CREDIT";
    controlType?: "AR" | "AP" | "BANK";
    parentCode?: string;
  };
  const accSeeds: AccSeed[] = [
    { code: "1000", name: "Current Assets", type: "ASSET", subtype: "Header" },
    { code: "1010", name: "Petty Cash", type: "ASSET", subtype: "Cash", controlType: "BANK", parentCode: "1000" },
    { code: "1020", name: "Bank — Operating Account", type: "ASSET", subtype: "Bank", controlType: "BANK", parentCode: "1000" },
    { code: "1100", name: "Accounts Receivable", type: "ASSET", subtype: "Receivable", controlType: "AR", parentCode: "1000" },
    { code: "1200", name: "Inventory", type: "ASSET", subtype: "Inventory", parentCode: "1000" },
    { code: "1500", name: "Fixed Assets", type: "ASSET", subtype: "Header" },
    { code: "1510", name: "Office Equipment", type: "ASSET", subtype: "Fixed asset", parentCode: "1500" },
    {
      code: "1520",
      name: "Accumulated Depreciation",
      type: "ASSET",
      subtype: "Contra-asset",
      normalBalance: "CREDIT",
      parentCode: "1500",
    },
    { code: "2000", name: "Current Liabilities", type: "LIABILITY", subtype: "Header" },
    { code: "2010", name: "Accounts Payable", type: "LIABILITY", subtype: "Payable", controlType: "AP", parentCode: "2000" },
    { code: "2100", name: "VAT Payable", type: "LIABILITY", subtype: "Tax", parentCode: "2000" },
    { code: "2200", name: "Withholding Tax Payable", type: "LIABILITY", subtype: "Tax", parentCode: "2000" },
    { code: "2300", name: "Accrued Expenses", type: "LIABILITY", subtype: "Accrual", parentCode: "2000" },
    { code: "3010", name: "Owner's Equity", type: "EQUITY", subtype: "Capital" },
    { code: "3020", name: "Retained Earnings", type: "EQUITY", subtype: "Retained earnings" },
    { code: "4010", name: "Sales Revenue", type: "REVENUE", subtype: "Operating revenue" },
    { code: "4020", name: "Service Revenue", type: "REVENUE", subtype: "Operating revenue" },
    { code: "5010", name: "Cost of Goods Sold", type: "EXPENSE", subtype: "COGS" },
    { code: "5020", name: "Salaries & Wages", type: "EXPENSE", subtype: "Payroll" },
    { code: "5030", name: "Rent Expense", type: "EXPENSE", subtype: "Occupancy" },
    { code: "5040", name: "Utilities Expense", type: "EXPENSE", subtype: "Occupancy" },
    { code: "5050", name: "Office Supplies", type: "EXPENSE", subtype: "Operating" },
    { code: "5060", name: "Depreciation Expense", type: "EXPENSE", subtype: "Operating" },
    { code: "5070", name: "Bank Charges", type: "EXPENSE", subtype: "Finance" },
    { code: "5080", name: "Marketing Expense", type: "EXPENSE", subtype: "Operating" },
  ];
  const accId: Record<string, string> = {};
  for (const a of accSeeds) {
    const created = await prisma.account.create({
      data: {
        companyId: company.id,
        code: a.code,
        name: a.name,
        type: a.type,
        subtype: a.subtype,
        normalBalance: a.normalBalance ?? (a.type === "ASSET" || a.type === "EXPENSE" ? "DEBIT" : "CREDIT"),
        isControlAccount: !!a.controlType,
        controlType: a.controlType,
        parentId: a.parentCode ? accId[a.parentCode] : null,
      },
    });
    accId[a.code] = created.id;
  }

  console.log("Creating cost centers…");
  const costCenters = await Promise.all(
    [
      { code: "CC-OPS", name: "Operations" },
      { code: "CC-SALES", name: "Sales" },
      { code: "CC-ADMIN", name: "Administration" },
    ].map((cc) => prisma.costCenter.create({ data: { companyId: company.id, ...cc } }))
  );
  void costCenters;

  console.log("Creating tax codes…");
  const vat15 = await prisma.taxCode.create({
    data: { companyId: company.id, code: "VAT15", name: "Standard VAT 15%", ratePercent: "15", appliesTo: "BOTH", accountId: accId["2100"] },
  });
  await prisma.taxCode.create({
    data: { companyId: company.id, code: "VAT0", name: "Zero-rated", ratePercent: "0", appliesTo: "BOTH", accountId: accId["2100"] },
  });

  console.log("Creating financial accounts…");
  const bankAccount = await prisma.financialAccount.create({
    data: {
      companyId: company.id,
      accountId: accId["1020"],
      name: "Bank — Operating (DBBL)",
      type: "BANK",
      currency: "USD",
      bankName: "Dutch-Bangla Bank",
      accountNumber: "0123456789",
      openingBalance: "300000",
    },
  });
  const cashAccount = await prisma.financialAccount.create({
    data: {
      companyId: company.id,
      accountId: accId["1010"],
      name: "Petty Cash",
      type: "CASH",
      currency: "USD",
      openingBalance: "15000",
    },
  });

  console.log("Creating customers & vendors…");
  const customerSeeds = [
    { code: "CUST-001", name: "Northwind Retail Ltd.", email: "ap@northwindretail.example" },
    { code: "CUST-002", name: "Bluewave Distributors", email: "accounts@bluewave.example" },
    { code: "CUST-003", name: "Gulshan Tech Park", email: "finance@gulshantech.example" },
    { code: "CUST-004", name: "Coral Coast Hospitality", email: "billing@coralcoast.example" },
  ];
  const customers = [];
  for (const c of customerSeeds) {
    customers.push(
      await prisma.customer.create({
        data: { companyId: company.id, currency: "USD", paymentTermsDays: 30, ...c },
      })
    );
  }

  const vendorSeeds = [
    { code: "VEND-001", name: "Chattogram Office Supplies", email: "sales@ctgoffice.example" },
    { code: "VEND-002", name: "Padma Logistics", email: "billing@padmalogistics.example" },
    { code: "VEND-003", name: "Skyline Utilities Co.", email: "accounts@skylineutil.example" },
    { code: "VEND-004", name: "Bengal Marketing Agency", email: "finance@bengalmarketing.example" },
  ];
  const vendors = [];
  for (const v of vendorSeeds) {
    vendors.push(
      await prisma.vendor.create({
        data: { companyId: company.id, currency: "USD", paymentTermsDays: 30, ...v },
      })
    );
  }

  function periodFor(date: Date) {
    return periods.find((p) => date >= p.startDate && date <= p.endDate)!;
  }
  void periodFor;

  console.log("Posting opening balances…");
  await postAndPost(company.id, new Date("2026-01-01"), "Opening balances", "OPENING", owner, [
    { accountId: accId["1020"], debit: "300000", credit: "0" },
    { accountId: accId["1010"], debit: "15000", credit: "0" },
    { accountId: accId["3010"], debit: "0", credit: "315000" },
  ]);

  console.log("Creating sales invoices…");
  const invoiceLinePool = [
    { description: "Consulting services — retainer", accountCode: "4020", price: 4500 },
    { description: "Product bundle — Q1 order", accountCode: "4010", price: 2800 },
    { description: "Software subscription (annual)", accountCode: "4020", price: 1200 },
    { description: "Bulk hardware supply", accountCode: "4010", price: 6100 },
  ];
  let invoiceCount = 0;
  for (let i = 0; i < 12; i++) {
    const customer = customers[i % customers.length];
    const date = addDays(new Date("2026-02-01"), i * 12);
    if (date > new Date("2026-08-20")) break;
    const dueDate = addDays(date, 30);
    const line1 = invoiceLinePool[i % invoiceLinePool.length];
    const line2 = invoiceLinePool[(i + 1) % invoiceLinePool.length];
    const qty1 = 1 + (i % 3);
    const qty2 = 1 + ((i + 1) % 2);
    const amount1 = new Decimal(line1.price).times(qty1);
    const amount2 = new Decimal(line2.price).times(qty2);
    const useTax = i % 2 === 0;
    const tax1 = useTax ? amount1.times(15).dividedBy(100) : new Decimal(0);
    const tax2 = useTax ? amount2.times(15).dividedBy(100) : new Decimal(0);
    const subtotal = amount1.plus(amount2);
    const taxTotal = tax1.plus(tax2);
    const total = subtotal.plus(taxTotal);

    const isDraft = i >= 10; // keep the two most recent as drafts
    const number = await prisma.$transaction((tx) => nextDocumentNumber(tx, company.id, "INVOICE"));

    const invoice = await prisma.salesInvoice.create({
      data: {
        companyId: company.id,
        customerId: customer.id,
        number,
        date,
        dueDate,
        currency: "USD",
        subtotal,
        taxTotal,
        total,
        amountPaid: 0,
        status: "DRAFT",
        createdById: arOfficer,
        lines: {
          create: [
            {
              lineNo: 1,
              description: line1.description,
              quantity: qty1,
              unitPrice: line1.price,
              taxCodeId: useTax ? vat15.id : null,
              revenueAccountId: accId[line1.accountCode],
              amount: amount1,
              taxAmount: tax1,
            },
            {
              lineNo: 2,
              description: line2.description,
              quantity: qty2,
              unitPrice: line2.price,
              taxCodeId: useTax ? vat15.id : null,
              revenueAccountId: accId[line2.accountCode],
              amount: amount2,
              taxAmount: tax2,
            },
          ],
        },
      },
    });
    invoiceCount++;

    if (isDraft) continue;

    const creditLines = new Map<string, Decimal>();
    creditLines.set(accId[line1.accountCode], (creditLines.get(accId[line1.accountCode]) ?? new Decimal(0)).plus(amount1));
    creditLines.set(accId[line2.accountCode], (creditLines.get(accId[line2.accountCode]) ?? new Decimal(0)).plus(amount2));
    if (taxTotal.greaterThan(0)) {
      creditLines.set(accId["2100"], (creditLines.get(accId["2100"]) ?? new Decimal(0)).plus(taxTotal));
    }
    const journalId = await postAndPost(company.id, date, `Sales invoice ${number}`, "SALES_INVOICE", arOfficer, [
      { accountId: accId["1100"], debit: total, credit: 0, customerId: customer.id, description: number },
      ...Array.from(creditLines.entries()).map(([accountId, amount]) => ({
        accountId,
        debit: new Decimal(0),
        credit: amount,
        description: number,
      })),
    ]);
    await prisma.salesInvoice.update({ where: { id: invoice.id }, data: { status: "ISSUED", journalId } });

    // Pay roughly two-thirds of issued invoices, fully or partially.
    if (i % 3 !== 2) {
      const payFull = i % 3 === 0;
      const payAmount = payFull ? total : total.times(0.5).toDecimalPlaces(2);
      const receiptDate = addDays(date, 5 + (i % 10));
      if (receiptDate <= new Date("2026-08-20")) {
        const receiptNumber = await prisma.$transaction((tx) => nextDocumentNumber(tx, company.id, "RECEIPT"));
        const receiptJournalId = await postAndPost(
          company.id,
          receiptDate,
          `Receipt ${receiptNumber}`,
          "RECEIPT",
          arOfficer,
          [
            { accountId: accId["1020"], debit: payAmount, credit: 0, description: receiptNumber },
            { accountId: accId["1100"], debit: 0, credit: payAmount, customerId: customer.id, description: receiptNumber },
          ]
        );
        await prisma.receipt.create({
          data: {
            companyId: company.id,
            customerId: customer.id,
            financialAccountId: bankAccount.id,
            journalId: receiptJournalId,
            number: receiptNumber,
            date: receiptDate,
            amount: payAmount,
            unappliedAmount: 0,
            method: "BANK_TRANSFER",
            createdById: arOfficer,
            applications: { create: [{ invoiceId: invoice.id, amount: payAmount }] },
          },
        });
        const newStatus = payAmount.greaterThanOrEqualTo(total) ? "PAID" : "PARTIALLY_PAID";
        await prisma.salesInvoice.update({ where: { id: invoice.id }, data: { amountPaid: payAmount, status: newStatus } });
      }
    } else if (dueDate < new Date("2026-08-20")) {
      await prisma.salesInvoice.update({ where: { id: invoice.id }, data: { status: "OVERDUE" } });
    }
  }
  console.log(`  ${invoiceCount} invoices created.`);

  console.log("Creating purchase bills…");
  const billLinePool = [
    { description: "Office stationery restock", accountCode: "5050", price: 320 },
    { description: "Warehouse rent — monthly", accountCode: "5030", price: 3200 },
    { description: "Electricity & water", accountCode: "5040", price: 540 },
    { description: "Digital marketing campaign", accountCode: "5080", price: 1800 },
    { description: "Freight & logistics", accountCode: "5010", price: 2100 },
  ];
  let billCount = 0;
  for (let i = 0; i < 10; i++) {
    const vendor = vendors[i % vendors.length];
    const date = addDays(new Date("2026-02-05"), i * 15);
    if (date > new Date("2026-08-20")) break;
    const dueDate = addDays(date, 30);
    const line = billLinePool[i % billLinePool.length];
    const qty = 1 + (i % 3);
    const amount = new Decimal(line.price).times(qty);
    const useTax = i % 2 === 1;
    const tax = useTax ? amount.times(15).dividedBy(100) : new Decimal(0);
    const total = amount.plus(tax);
    const isDraft = i >= 8;

    const number = await prisma.$transaction((tx) => nextDocumentNumber(tx, company.id, "BILL"));
    const bill = await prisma.purchaseBill.create({
      data: {
        companyId: company.id,
        vendorId: vendor.id,
        number,
        date,
        dueDate,
        currency: "USD",
        subtotal: amount,
        taxTotal: tax,
        total,
        amountPaid: 0,
        status: "DRAFT",
        createdById: apOfficer,
        lines: {
          create: [
            {
              lineNo: 1,
              description: line.description,
              quantity: qty,
              unitPrice: line.price,
              taxCodeId: useTax ? vat15.id : null,
              expenseAccountId: accId[line.accountCode],
              amount,
              taxAmount: tax,
            },
          ],
        },
      },
    });
    billCount++;
    if (isDraft) continue;

    const debitLines: DraftLineInput[] = [{ accountId: accId[line.accountCode], debit: amount, credit: 0, description: number }];
    if (tax.greaterThan(0)) debitLines.push({ accountId: accId["2100"], debit: tax, credit: 0, description: number });
    const journalId = await postAndPost(company.id, date, `Purchase bill ${number}`, "PURCHASE_BILL", apOfficer, [
      ...debitLines,
      { accountId: accId["2010"], debit: 0, credit: total, vendorId: vendor.id, description: number },
    ]);
    await prisma.purchaseBill.update({ where: { id: bill.id }, data: { status: "APPROVED", journalId } });

    if (i % 3 !== 2) {
      const payFull = i % 2 === 0;
      const payAmount = payFull ? total : total.times(0.5).toDecimalPlaces(2);
      const paymentDate = addDays(date, 4 + (i % 8));
      if (paymentDate <= new Date("2026-08-20")) {
        const paymentNumber = await prisma.$transaction((tx) => nextDocumentNumber(tx, company.id, "PAYMENT"));
        const paymentJournalId = await postAndPost(
          company.id,
          paymentDate,
          `Payment ${paymentNumber}`,
          "PAYMENT",
          apOfficer,
          [
            { accountId: accId["2010"], debit: payAmount, credit: 0, vendorId: vendor.id, description: paymentNumber },
            { accountId: accId["1020"], debit: 0, credit: payAmount, description: paymentNumber },
          ]
        );
        await prisma.payment.create({
          data: {
            companyId: company.id,
            vendorId: vendor.id,
            financialAccountId: bankAccount.id,
            journalId: paymentJournalId,
            number: paymentNumber,
            date: paymentDate,
            amount: payAmount,
            unappliedAmount: 0,
            method: "BANK_TRANSFER",
            createdById: apOfficer,
            applications: { create: [{ billId: bill.id, amount: payAmount }] },
          },
        });
        const newStatus = payAmount.greaterThanOrEqualTo(total) ? "PAID" : "PARTIALLY_PAID";
        await prisma.purchaseBill.update({ where: { id: bill.id }, data: { amountPaid: payAmount, status: newStatus } });
      }
    } else if (dueDate < new Date("2026-08-20")) {
      await prisma.purchaseBill.update({ where: { id: bill.id }, data: { status: "OVERDUE" } });
    }
  }
  console.log(`  ${billCount} bills created.`);

  console.log("Posting manual adjusting journals…");
  await postAndPost(company.id, new Date("2026-08-01"), "August depreciation — office equipment", "ADJUSTMENT", accountant, [
    { accountId: accId["5060"], debit: "250", credit: "0" },
    { accountId: accId["1520"], debit: "0", credit: "250" },
  ]);
  await postAndPost(company.id, new Date("2026-08-05"), "Monthly bank charges", "ADJUSTMENT", accountant, [
    { accountId: accId["5070"], debit: "45", credit: "0" },
    { accountId: accId["1020"], debit: "0", credit: "45" },
  ]);
  // Left pending approval on purpose, to demonstrate the maker-checker queue.
  await prisma.$transaction((tx) =>
    createDraftJournal(tx, {
      companyId: company.id,
      date: new Date("2026-08-15"),
      memo: "Accrued rent — August (pending review)",
      source: "MANUAL",
      createdById: bookkeeper,
      lines: [
        { accountId: accId["5030"], debit: "3200", credit: "0" },
        { accountId: accId["2300"], debit: "0", credit: "3200" },
      ],
    })
  );

  console.log("Creating bank statement lines & a reconciliation…");
  const bankTxSeeds = [
    { date: "2026-07-02", description: "Monthly account maintenance fee", amount: "-25.00" },
    { date: "2026-07-10", description: "Wire transfer — Northwind Retail Ltd.", amount: "4500.00" },
    { date: "2026-07-18", description: "Card terminal settlement", amount: "1200.00" },
    { date: "2026-07-25", description: "Vendor payment — Padma Logistics", amount: "-2100.00" },
    { date: "2026-08-03", description: "Unidentified deposit", amount: "375.00" },
    { date: "2026-08-08", description: "Bank service charge", amount: "-45.00" },
  ];
  for (const t of bankTxSeeds) {
    await prisma.bankTransaction.create({
      data: {
        financialAccountId: bankAccount.id,
        date: new Date(t.date),
        description: t.description,
        amount: t.amount,
        importBatch: "seed",
      },
    });
  }
  const julyEnd = new Date("2026-07-31");
  const julyActivity = await getAccountActivity(company.id, { to: julyEnd });
  const julyBookBalance = julyActivity.find((a) => a.accountId === accId["1020"])?.balance ?? new Decimal(0);
  await prisma.reconciliation.create({
    data: {
      companyId: company.id,
      financialAccountId: bankAccount.id,
      periodEnd: julyEnd,
      statementBalance: julyBookBalance,
      bookBalance: julyBookBalance,
      status: "COMPLETED",
      completedById: users.TREASURER.id,
      completedAt: new Date("2026-08-02"),
    },
  });

  void cashAccount;

  console.log("Seed complete.");
  console.log("");
  console.log("Log in with any of:");
  for (const u of userSeeds) console.log(`  ${u.email} / password123  (${u.role})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
