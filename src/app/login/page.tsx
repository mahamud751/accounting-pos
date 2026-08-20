import { redirect } from "next/navigation";
import { ShieldCheck, GitBranch, BarChart3 } from "lucide-react";
import { getAuthContext } from "@/lib/context";
import { BrandMark } from "@/components/layout/brand";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const ctx = await getAuthContext();
  if (ctx) redirect("/dashboard");

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-2">
      <div className="login-mesh relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-semibold tracking-tight">FinanceOS</span>
        </div>

        <div className="relative z-10 max-w-lg">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">Audit-ready ledger</p>
          <h2 className="font-display mt-3 text-[2.75rem] leading-[1.12] text-white">
            One reliable financial source of truth.
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/60">
            From the first transaction to closing, compliance, reporting and audit —
            double-entry books, controlled approvals and traceable numbers.
          </p>

          <div className="mt-10 grid gap-3">
            {[
              { icon: ShieldCheck, text: "Maker-checker approvals & immutable posted ledgers" },
              { icon: GitBranch, text: "Multi-company chart of accounts, one source of truth" },
              { icon: BarChart3, text: "Statements that drill down to source documents" },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/80 backdrop-blur-sm"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-action/20 text-white">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-white/35">FinanceOS · Development baseline</p>
      </div>

      <div className="flex items-center justify-center bg-background p-6 sm:p-10">
        <div className="w-full max-w-[400px] animate-fade-up">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2.5">
              <BrandMark />
              <span className="text-lg font-semibold tracking-tight">FinanceOS</span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Access your organization&apos;s books.</p>
            <div className="mt-6">
              <LoginForm />
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-border bg-surface/70 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Demo credentials</p>
            <p className="mt-1">Password for all accounts: <span className="font-mono text-foreground">password123</span></p>
            <p className="mt-2 font-mono">owner@financeos.dev — Organization Owner</p>
            <p className="font-mono">accountant@financeos.dev — Accountant</p>
            <p className="font-mono">ar@financeos.dev / ap@financeos.dev — AR / AP Officer</p>
          </div>
        </div>
      </div>
    </div>
  );
}
