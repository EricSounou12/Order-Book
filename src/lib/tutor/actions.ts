"use server";

import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { createConversation } from "@/lib/tutor/conversations";

/**
 * Creates a conversation (optionally scoped to a topic the user owns) and
 * navigates to it. A server action rather than a GET page so that link
 * prefetching, refreshes, and crawlers can never mint conversations.
 */
export async function startConversationAction(topicId?: string | null) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  let validTopicId: string | null = null;
  if (topicId) {
    const topic = await prisma.topic.findFirst({
      where: { id: topicId, notebook: { course: { semester: { userId } } } },
      select: { id: true },
    });
    if (!topic) throw new Error("Topic not found");
    validTopicId = topic.id;
  }

  const conversation = await createConversation({ userId, topicId: validTopicId });
  redirect(`/app/chat/${conversation.id}`);
}
