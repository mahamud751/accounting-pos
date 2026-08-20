"use client";

import Link from "next/link";
import { ShieldAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const isForbidden = error.message === "You do not have permission to perform this action.";

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
      <div
        className={
          isForbidden
            ? "flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-bg text-warning shadow-sm"
            : "flex h-14 w-14 items-center justify-center rounded-2xl bg-risk-bg text-risk shadow-sm"
        }
      >
        {isForbidden ? <ShieldAlert className="h-6 w-6" /> : <TriangleAlert className="h-6 w-6" />}
      </div>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {isForbidden ? "You don't have access to this page" : "Something went wrong"}
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {isForbidden
            ? "Your role doesn't include this permission. Ask an organization owner to adjust it in Settings → Users & Roles."
            : "An unexpected error occurred while loading this page."}
        </p>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="secondary">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
        {!isForbidden && (
          <Button variant="outline" onClick={() => reset()}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
