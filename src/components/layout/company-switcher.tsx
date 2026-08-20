"use client";

import { useTransition } from "react";
import { Building2, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import { switchCompanyAction } from "@/lib/actions/auth-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function CompanySwitcher({
  activeCompanyId,
  companies,
}: {
  activeCompanyId: string;
  companies: { id: string; name: string; code: string }[];
}) {
  const [pending, startTransition] = useTransition();
  const active = companies.find((c) => c.id === activeCompanyId);

  function select(companyId: string) {
    if (companyId === activeCompanyId) return;
    startTransition(async () => {
      try {
        await switchCompanyAction(companyId);
      } catch {
        toast.error("Could not switch company.");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          disabled={pending}
          className="flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-sm font-medium shadow-sm transition-colors hover:bg-surface-muted disabled:opacity-60"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-action-soft text-action">
            <Building2 className="h-3.5 w-3.5" />
          </span>
          <span className="max-w-44 truncate">{active?.name}</span>
          <span className="hidden rounded-md bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted-foreground sm:inline">
            {active?.code}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel>Switch company</DropdownMenuLabel>
        {companies.map((c) => (
          <DropdownMenuItem
            key={c.id}
            className={c.id === activeCompanyId ? "bg-action-soft font-medium text-action" : ""}
            onSelect={() => select(c.id)}
          >
            <span className="truncate">{c.name}</span>
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">{c.code}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
