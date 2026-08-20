import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AccessDenied({ action = "perform this action" }: { action?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-bg text-warning shadow-sm">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">You don&apos;t have access to this page</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Your role doesn&apos;t include permission to {action}. Ask an organization owner to adjust it in
          Settings → Users &amp; Roles.
        </p>
      </div>
      <Button asChild variant="secondary">
        <Link href="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}
