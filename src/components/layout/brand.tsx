import { Landmark } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-10 w-10" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const icon = size === "lg" ? "h-5 w-5" : "h-4 w-4";
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-lg bg-gradient-to-br from-action to-[#1e3ad4] text-white shadow-[0_6px_16px_rgba(59,91,253,0.35)]",
        dim,
        className
      )}
    >
      <Landmark className={icon} />
    </div>
  );
}
