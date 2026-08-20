"use client";

import { useTransition } from "react";
import Link from "next/link";
import { LogOut, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { logoutAction } from "@/lib/actions/auth-actions";
import { roleLabel } from "@/lib/permissions";
import type { Role } from "@prisma/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({
  name,
  email,
  role,
}: {
  name: string;
  email: string;
  role: Role;
}) {
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      try {
        await logoutAction();
      } catch {
        toast.error("Could not sign out. Please try again.");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          disabled={pending}
          className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-surface-muted disabled:opacity-60"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-navy-800 to-navy-950 text-xs font-semibold text-white ring-2 ring-white shadow-sm">
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden text-left sm:block">
            <div className="text-sm font-medium leading-tight">{name}</div>
            <div className="text-[11px] leading-tight text-muted-foreground">{roleLabel(role)}</div>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          <div className="font-medium text-foreground">{name}</div>
          <div className="mt-0.5 font-normal">{email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/company" className="flex items-center gap-2">
            <UserIcon className="h-4 w-4" /> Account &amp; settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-risk" onSelect={signOut}>
          <LogOut className="h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
