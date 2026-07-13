import type { ConversationMode } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { resolveModelForTask } from "@/lib/ai/get-model";

export async function createConversation(params: {
  userId: string;
  topicId?: string | null;
  mode?: ConversationMode;
  title?: string;
}) {
  const { userId, topicId, mode = "SOCRATIC_TUTOR", title = "New conversation" } = params;
  const resolved = await resolveModelForTask(userId, "TUTOR");

  return prisma.conversation.create({
    data: {
      userId,
      topicId: topicId ?? null,
      mode,
      title,
      provider: resolved.provider,
      model: resolved.model,
    },
  });
}

export async function listConversations(userId: string) {
  return prisma.conversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 50,
    include: { topic: { select: { name: true } } },
  });
}

export async function getConversationWithMessages(userId: string, conversationId: string) {
  return prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

export async function appendMessage(params: {
  conversationId: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  citations?: unknown;
}) {
  const { conversationId, role, content, citations } = params;

  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        role,
        content,
        citations: citations ? (citations as object) : undefined,
      },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
  ]);

  return message;
}

/** Auto-titles a fresh conversation from the student's first message. */
export async function maybeTitleConversation(conversationId: string, firstUserMessage: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { title: true },
  });
  if (conversation?.title !== "New conversation") return;

  const title = firstUserMessage.trim().slice(0, 60) || "New conversation";
  await prisma.conversation.update({ where: { id: conversationId }, data: { title } });
}
