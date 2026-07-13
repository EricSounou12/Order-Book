import { redirect } from "next/navigation";
import type { ConversationMode } from "@prisma/client";

import { auth } from "@/lib/auth/auth";
import { createConversation } from "@/lib/tutor/conversations";

export default async function NewChatPage({
  searchParams,
}: {
  searchParams: Promise<{ topicId?: string; mode?: string }>;
}) {
  const { topicId, mode } = await searchParams;
  const session = await auth();
  const userId = session!.user.id;

  const conversation = await createConversation({
    userId,
    topicId: topicId || null,
    mode: (mode as ConversationMode) || undefined,
  });

  redirect(`/app/chat/${conversation.id}`);
}
