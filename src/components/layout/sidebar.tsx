"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "./nav-config";
import { BrandMark } from "./brand";

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
      {NAV_GROUPS.map((group, index) => (
        <div key={group.label} className={cn(index > 0 && "mt-5 border-t border-white/[0.06] pt-5")}>
          <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
            {group.label}
          </div>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[13px] transition-all",
                    active
                      ? "bg-white/10 text-white font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-white/55 hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-action shadow-[0_0_8px_rgba(59,91,253,0.7)]" />
                  )}
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                      active ? "bg-action/25 text-white" : "bg-white/[0.04] text-white/45 group-hover:bg-white/[0.08] group-hover:text-white"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden w-[268px] shrink-0 flex-col border-r border-white/[0.06] bg-gradient-to-b from-navy-900 to-navy-950 text-white md:flex">
      <div className="flex h-16 items-center gap-2.5 px-4">
        <BrandMark size="sm" />
        <div className="min-w-0">
          <div className="text-[15px] font-semibold leading-none tracking-tight">FinanceOS</div>
          <div className="mt-1 text-[11px] leading-none text-white/40">Ledger · Audit-ready</div>
        </div>
      </div>
      <NavLinks />
      <div className="mx-3 mb-3 flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3 py-3">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-action" />
        <p className="text-[11px] leading-relaxed text-white/45">
          Posted entries are immutable. Corrections go through reversal.
        </p>
      </div>
    </aside>
  );
}
