"use client";

import * as React from "react";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function EditorDialog({
  triggerLabel,
  title,
  description,
  icon,
  size = "xl",
  children,
}: {
  triggerLabel: React.ReactNode;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  size?: "md" | "lg" | "xl";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent title={title} description={description} icon={icon ?? <Plus className="h-5 w-5" />} size={size} bodyClassName="flex flex-col overflow-hidden p-0">
        {children}
      </DialogContent>
    </Dialog>
  );
}
