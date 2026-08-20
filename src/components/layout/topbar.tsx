import type { AuthContext } from "@/lib/context";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import { UserMenu } from "@/components/layout/user-menu";
import { MobileNav } from "@/components/layout/mobile-nav";

export function Topbar({ ctx }: { ctx: AuthContext }) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/80 bg-surface/80 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <MobileNav />
        <CompanySwitcher activeCompanyId={ctx.company.id} companies={ctx.companies} />
      </div>
      <UserMenu name={ctx.user.name} email={ctx.user.email} role={ctx.role} />
    </header>
  );
}
