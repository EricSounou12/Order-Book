"use client";

import { useEffect, useRef } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { AlertCircle, GraduationCap, Loader2, RotateCw } from "lucide-react";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ChatMessage, type ChatCitation } from "@/components/chat/chat-message";
import { ChatComposer } from "@/components/chat/chat-composer";

type AthenaMessage = UIMessage<{ citations?: ChatCitation[] }>;

export function ChatView({
  conversationId,
  initialMessages,
  emptyStateHint,
}: {
  conversationId: string;
  initialMessages: AthenaMessage[];
  emptyStateHint: string;
}) {
  const { messages, sendMessage, status, stop, error, regenerate } = useChat<AthenaMessage>({
    id: conversationId,
    messages: initialMessages,
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status, error]);

  const isBusy = status === "submitted" || status === "streaming";

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
      <ScrollArea className="flex-1 px-4">
        <div className="flex flex-col gap-6 py-6">
          {messages.length === 0 && (
            <div className="text-muted-foreground flex flex-col items-center gap-3 py-16 text-center">
              <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-full">
                <GraduationCap className="size-6" />
              </span>
              <p className="max-w-sm text-sm">{emptyStateHint}</p>
            </div>
          )}
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              role={message.role}
              text={message.parts
                .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
                .map((p) => p.text)
                .join("")}
              citations={message.metadata?.citations}
            />
          ))}
          {status === "submitted" && (
            <div className="text-muted-foreground flex items-center gap-2 pl-10 text-sm">
              <Loader2 className="size-3.5 animate-spin" /> Thinking...
            </div>
          )}
          {error && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive flex items-start gap-2 rounded-lg border p-3 text-sm">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div className="flex-1">
                <p className="font-medium">Something went wrong</p>
                <p className="text-destructive/80 text-xs">
                  {error.message || "The tutor couldn't respond. Check your provider settings and try again."}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => regenerate()}>
                <RotateCw className="size-3.5" /> Retry
              </Button>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      <div className="p-4 pt-0">
        <ChatComposer
          disabled={isBusy}
          isStreaming={status === "streaming"}
          onStop={stop}
          onSend={(text) => sendMessage({ text })}
        />
      </div>
    </div>
  );
}
