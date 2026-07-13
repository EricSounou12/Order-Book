"use client";

import { useRef, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function InlineCreateForm({
  action,
  placeholder,
  hiddenFields,
}: {
  action: (formData: FormData) => Promise<void>;
  placeholder: string;
  hiddenFields?: Record<string, string>;
}) {
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={(formData) => {
        // `required` doesn't catch whitespace-only input — trim here and skip
        // the server round trip entirely when nothing real was typed.
        const name = String(formData.get("name") ?? "").trim();
        if (!name) {
          formRef.current?.reset();
          return;
        }
        formData.set("name", name);
        startTransition(async () => {
          try {
            await action(formData);
            formRef.current?.reset();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Something went wrong");
          }
        });
      }}
      className="flex items-center gap-2"
    >
      {hiddenFields &&
        Object.entries(hiddenFields).map(([key, value]) => (
          <input key={key} type="hidden" name={key} value={value} />
        ))}
      <Input name="name" placeholder={placeholder} required className="h-8 text-sm" />
      <Button type="submit" size="icon" variant="secondary" className="size-8 shrink-0" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
      </Button>
    </form>
  );
}
