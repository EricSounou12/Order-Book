"use client";

import { useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function DeleteIconButton({
  action,
  id,
  label,
}: {
  action: (id: string) => Promise<void>;
  id: string;
  label: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="text-muted-foreground hover:text-destructive size-6 shrink-0"
      aria-label={`Delete ${label}`}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await action(id);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to delete");
          }
        })
      }
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
    </Button>
  );
}
