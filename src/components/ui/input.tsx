import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-border-strong bg-surface px-3 py-1 text-sm shadow-sm transition-all placeholder:text-muted-foreground/80 hover:border-neutral/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/30 focus-visible:border-action disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
