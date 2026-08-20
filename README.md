# FinanceOS

An audit-ready, multi-company accounting platform: chart of accounts, general
ledger with a controlled posting engine, AR (customers/invoices/receipts), AP
(vendors/bills/payments), banking with reconciliation, and core financial
statements — built on Next.js, TypeScript, Prisma and PostgreSQL.

This implements the **MVP boundary** of the FinanceOS PRD (multi-company
setup, chart of accounts, GL posting, AR/AP, bank reconciliation, core
statements, roles/approvals, audit log) as a fully working system. See
[Scope & what's not built yet](#scope--whats-not-built-yet) below for what's
intentionally deferred (fixed assets, budgeting, inventory, payroll,
consolidation, multi-currency, file attachments) — the schema in
`prisma/schema.prisma` is written so those modules can be added without
reshaping what's already here.

## Requirements

- Node.js 20+
- A local PostgreSQL server (no Docker needed) — on macOS: `brew install postgresql@17 && brew services start postgresql@17`

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Create the database (adjust the user/host if yours differs)
createdb financeos

# 3. Configure environment
cp .env.example .env   # then edit DATABASE_URL / AUTH_SECRET if needed

# 4. Apply the schema
npx prisma migrate dev

# 5. Seed demo data (organization, company, chart of accounts, users,
#    ~6 months of invoices/bills/receipts/payments/journals, bank
#    statement lines and a completed reconciliation)
npx prisma db seed

# 6. Start the app
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

### Demo credentials (password: `password123` for all)

| Email | Role |
|---|---|
| owner@financeos.dev | Organization Owner |
| cfo@financeos.dev | CFO / Finance Head |
| accountant@financeos.dev | Accountant |
| bookkeeper@financeos.dev | Bookkeeper |
| ar@financeos.dev | AR Officer |
| ap@financeos.dev | AP Officer |
| treasurer@financeos.dev | Treasurer |
| auditor@financeos.dev | Auditor (read-only) |

Try logging in as `owner@financeos.dev`, creating a manual journal — it lands
in `SUBMITTED` status and the owner cannot approve their own entry
(maker-checker) — then log in as `accountant@financeos.dev` to approve and
post it.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AUTH_SECRET` | Random secret used to sign session cookies (generate with `openssl rand -hex 32`) |

## Architecture

- **`prisma/schema.prisma`** — the data model: organizations/companies,
  chart of accounts, fiscal years/periods, the ledger (journals + lines), AR,
  AP, banking/reconciliation, tax codes, audit events.
- **`src/lib/ledger.ts`** — the posting engine. All balanced-journal
  validation, period-lock enforcement, atomic document numbering, and
  reversal logic lives here. UI and server actions never write journal rows
  directly (per PRD §8.2: "UI and integration endpoints must never write
  directly to ledger tables").
- **`src/lib/reports.ts`** — trial balance, P&L, balance sheet, AR/AP aging,
  computed live from posted journal lines only (never drafts).
- **`src/lib/permissions.ts`** — the role → capability matrix, enforced
  server-side in every server action via `requireCapability(...)`.
- **`src/lib/actions/*`** — server actions, one file per domain
  (settings/journals/AR/AP/banking). Each mutation is wrapped in a Prisma
  transaction and writes an `AuditEvent`.
- **`src/app/(app)/*`** — the authenticated app shell and pages, organized to
  match the PRD's navigation groups (Sales, Purchases, Banking, Accounting,
  Reports, Settings).

### Business rules enforced

- Every posted journal has ≥2 lines and balances (debit total = credit
  total) — validated both client-side (live) and server-side (authoritative).
- Posted journals are immutable; corrections go through `reverseJournal`,
  which creates a linked mirror-image entry.
- Maker-checker: the user who submits a journal cannot also approve/post it.
- Hard-closed periods reject postings; soft-closed periods require an
  elevated role (`period:close` capability).
- AR/AP/Bank "control accounts" are flagged in the chart of accounts and
  blocked from direct manual-journal posting — they can only move through
  the invoice/bill/receipt/payment subledger flows.
- All money fields are PostgreSQL `NUMERIC`/`Decimal` — no floating-point
  arithmetic.

## Scope & what's not built yet

Built and fully wired end-to-end: multi-company setup, chart of accounts,
fiscal years/periods with soft/hard close, GL journals (create → submit →
approve/reject → post → reverse), customers, sales invoices (draft → issue →
void) with tax calculation, receipts with multi-invoice application, vendors,
purchase bills (with duplicate-bill warning) with tax calculation, payments
with multi-bill application, bank/cash accounts, manual bank-statement-line
entry and matching, bank reconciliation, trial balance, P&L, balance sheet,
AR/AP aging, an executive dashboard, role-based access control, and an
append-only audit log.

Deferred (present in the PRD but out of scope for this pass — the schema
doesn't preclude adding them later):

- Fixed assets & depreciation, inventory/COGS costing, payroll accounting,
  budgeting/forecasting, intercompany/consolidation.
- Multi-currency / FX revaluation (the schema stores a `currency` per
  document but there's no rate table or translation yet — everything here
  assumes a single operating currency).
- File attachments (would need object storage; explicitly out of scope for
  a Docker-free local setup).
- Automated bank-statement import (CSV/OFX) and confidence-scored
  auto-matching — statement lines are entered manually and matched by hand.
- SSO/MFA, webhooks/API, scheduled reports, custom report builder.
- Granular per-field ABAC (amount thresholds, branch/department scoping) —
  the current model is role-based per organization.

## Useful commands

```bash
npx prisma studio        # browse the database visually
npx prisma migrate dev   # create/apply a new migration after editing schema.prisma
npx prisma db seed       # re-seed (wipes and recreates the demo org)
npm run lint             # ESLint
npx tsc --noEmit         # type-check
```
