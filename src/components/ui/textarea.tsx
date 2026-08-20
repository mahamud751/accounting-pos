import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-20 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm shadow-sm transition-all placeholder:text-muted-foreground/80 hover:border-neutral/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/30 focus-visible:border-action disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
