import { cn } from "@/lib/utils";

type Tone = "neutral" | "info" | "warning" | "positive" | "risk";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-neutral-bg text-neutral ring-neutral/15",
  info: "bg-info-bg text-info ring-info/15",
  warning: "bg-warning-bg text-warning ring-warning/20",
  positive: "bg-positive-bg text-positive ring-positive/15",
  risk: "bg-risk-bg text-risk ring-risk/15",
};

const DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-neutral",
  info: "bg-info",
  warning: "bg-warning",
  positive: "bg-positive",
  risk: "bg-risk",
};

const STATUS_TONE: Record<string, Tone> = {
  DRAFT: "neutral",
  SUBMITTED: "warning",
  PENDING: "warning",
  APPROVED: "info",
  ISSUED: "info",
  POSTED: "positive",
  PAID: "positive",
  COMPLETED: "positive",
  RECONCILED: "positive",
  MATCHED: "info",
  UNMATCHED: "neutral",
  PARTIALLY_PAID: "warning",
  IN_PROGRESS: "warning",
  OVERDUE: "risk",
  DISPUTED: "risk",
  REJECTED: "risk",
  VOID: "neutral",
  REVERSED: "neutral",
  OPEN: "positive",
  SOFT_CLOSED: "warning",
  HARD_CLOSED: "risk",
  ACTIVE: "positive",
  INACTIVE: "neutral",
};

function label(status: string) {
  return status
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const tone = STATUS_TONE[status.toUpperCase()] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        TONE_CLASSES[tone],
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[tone])} />
      {label(status)}
    </span>
  );
}
