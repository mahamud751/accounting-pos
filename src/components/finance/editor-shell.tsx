import type { ReactNode } from "react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { DialogFooter } from "@/components/ui/dialog";

export function EditorShell({
  embedded,
  children,
  footer,
  footerClassName,
}: {
  embedded?: boolean;
  children: ReactNode;
  footer: ReactNode;
  footerClassName?: string;
}) {
  if (embedded) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        <DialogFooter className={footerClassName}>{footer}</DialogFooter>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="pt-5">{children}</CardContent>
      <CardFooter className={footerClassName ?? "justify-end"}>{footer}</CardFooter>
    </Card>
  );
}
