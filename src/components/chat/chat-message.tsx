"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, GraduationCap, User } from "lucide-react";

import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export type ChatCitation = {
  index: number;
  documentId: string;
  documentTitle: string;
};

export function ChatMessage({
  role,
  text,
  citations,
}: {
  role: "user" | "assistant" | "system";
  text: string;
  citations?: ChatCitation[];
}) {
  if (!text && (!citations || citations.length === 0)) return null;
  const isUser = role === "user";

  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <Avatar className="mt-0.5 size-7 shrink-0">
        <AvatarFallback className={isUser ? "bg-secondary" : "bg-primary/10 text-primary"}>
          {isUser ? <User className="size-3.5" /> : <GraduationCap className="size-3.5" />}
        </AvatarFallback>
      </Avatar>
      <div className={cn("flex min-w-0 max-w-[80%] flex-col gap-2", isUser && "items-end")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
            isUser ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          <div className="prose prose-sm dark:prose-invert prose-p:my-2 prose-pre:my-2 max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
          </div>
        </div>
        {citations && citations.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {citations.map((c) => (
              <span
                key={c.index}
                className="border-border bg-background text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"
                title={c.documentTitle}
              >
                <BookOpen className="size-3" />
                [{c.index}] {c.documentTitle}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
