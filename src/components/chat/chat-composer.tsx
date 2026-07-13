"use client";

import { useState } from "react";
import { ArrowUp, Loader2, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function ChatComposer({
  onSend,
  onStop,
  disabled,
  isStreaming,
}: {
  onSend: (text: string) => void;
  onStop: () => void;
  disabled: boolean;
  isStreaming: boolean;
}) {
  const [value, setValue] = useState("");

  function submit() {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue("");
  }

  return (
    <div className="border-border bg-background flex items-end gap-2 rounded-xl border p-2 shadow-sm">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Ask a question, paste your work, or say what you're studying..."
        rows={1}
        className="max-h-48 min-h-9 flex-1 resize-none border-0 shadow-none focus-visible:ring-0"
      />
      {isStreaming ? (
        <Button type="button" size="icon" variant="secondary" onClick={onStop}>
          <Square className="size-3.5 fill-current" />
        </Button>
      ) : (
        <Button type="button" size="icon" onClick={submit} disabled={disabled || !value.trim()}>
          {disabled ? <Loader2 className="animate-spin" /> : <ArrowUp />}
        </Button>
      )}
    </div>
  );
}
