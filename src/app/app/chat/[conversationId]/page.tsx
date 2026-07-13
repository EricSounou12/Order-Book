import { notFound } from "next/navigation";
import type { UIMessage } from "ai";

import { auth } from "@/lib/auth/auth";
import { getConversationWithMessages } from "@/lib/tutor/conversations";
import { ChatView } from "@/components/chat/chat-view";
import type { ChatCitation } from "@/components/chat/chat-message";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const session = await auth();
  const userId = session!.user.id;

  const conversation = await getConversationWithMessages(userId, conversationId);
  if (!conversation) notFound();

  const initialMessages: UIMessage<{ citations?: ChatCitation[] }>[] = conversation.messages
    .filter((m) => m.role !== "SYSTEM")
    .map((m) => ({
      id: m.id,
      role: m.role === "USER" ? "user" : "assistant",
      parts: [{ type: "text", text: m.content }],
      metadata: m.citations ? { citations: m.citations as unknown as ChatCitation[] } : undefined,
    }));

  return (
    <ChatView
      conversationId={conversation.id}
      initialMessages={initialMessages}
      emptyStateHint="Ask me anything about what you're studying. I'll teach you through it rather than just handing over the answer."
    />
  );
}
