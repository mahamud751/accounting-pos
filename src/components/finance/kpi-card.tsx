import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Tone = "positive" | "info" | "warning" | "risk" | "neutral";

const TONE: Record<Tone, { icon: string; value: string }> = {
  positive: { icon: "bg-positive-bg text-positive", value: "text-foreground" },
  info: { icon: "bg-info-bg text-info", value: "text-foreground" },
  warning: { icon: "bg-warning-bg text-warning", value: "text-foreground" },
  risk: { icon: "bg-risk-bg text-risk", value: "text-risk" },
  neutral: { icon: "bg-neutral-bg text-neutral", value: "text-foreground" },
};

export function KpiCard({
  label,
  value,
  helper,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: string;
  helper?: string;
  tone?: Tone;
  icon?: ReactNode;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-px",
          tone === "positive" && "bg-gradient-to-r from-positive/0 via-positive/50 to-positive/0",
          tone === "info" && "bg-gradient-to-r from-action/0 via-action/50 to-action/0",
          tone === "warning" && "bg-gradient-to-r from-warning/0 via-warning/50 to-warning/0",
          tone === "risk" && "bg-gradient-to-r from-risk/0 via-risk/50 to-risk/0"
        )}
      />
      <CardContent className="pt-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {label}
            </div>
            <div className={cn("mt-2 text-[clamp(1.2rem,1.8vw,1.65rem)] font-semibold leading-none tracking-tight tabular-nums", TONE[tone].value)}>
              {value}
            </div>
            {helper && <div className="mt-2 text-xs text-muted-foreground">{helper}</div>}
          </div>
          {icon && (
            <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", TONE[tone].icon)}>
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
