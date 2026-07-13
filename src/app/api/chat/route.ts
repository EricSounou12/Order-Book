import { APICallError, convertToModelMessages, streamText, type UIMessage } from "ai";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { buildLanguageModel } from "@/lib/ai/get-model";
import { getProvider } from "@/lib/ai/registry";
import { retrieveContext } from "@/lib/rag/retrieve";
import { buildTutorSystemPrompt } from "@/lib/tutor/system-prompt";
import { getUserMemory, getWeakTopics, touchStudyStreak } from "@/lib/tutor/memory";
import { appendMessage, maybeTitleConversation } from "@/lib/tutor/conversations";

function friendlyErrorMessage(error: unknown, providerLabel: string): string {
  if (APICallError.isInstance(error)) {
    if (error.statusCode === 401 || error.statusCode === 403) {
      return `${providerLabel} rejected the request — check that your API key in Settings is valid.`;
    }
    if (error.statusCode === 429) {
      return `${providerLabel} rate-limited this request. Wait a moment and try again.`;
    }
    return `${providerLabel} couldn't be reached (${error.statusCode ?? "network error"}). Try again, or switch models in Settings.`;
  }
  return "Something went wrong generating a response. Please try again.";
}

export const maxDuration = 60;

function lastUserText(messages: UIMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  if (!last) return "";
  return last.parts
    .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join("\n");
}

function uiMessageText(message: UIMessage): string {
  return message.parts
    .filter((p): p is Extract<typeof p, { type: "text" }> => p.type === "text")
    .map((p) => p.text)
    .join("\n");
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;

  const { id: conversationId, messages } = (await request.json()) as {
    id: string;
    messages: UIMessage[];
  };

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const query = lastUserText(messages);

  if (query) {
    await appendMessage({ conversationId, role: "USER", content: query });
    await maybeTitleConversation(conversationId, query);
    await touchStudyStreak(userId);
  }

  const providerLabel = getProvider(conversation.provider).label;

  let setup;
  try {
    const [context, memory, weakTopics] = await Promise.all([
      query
        ? retrieveContext({ userId, query, topicId: conversation.topicId ?? undefined })
        : Promise.resolve({ chunks: [], citationsBlock: "" }),
      getUserMemory(userId),
      getWeakTopics(userId),
    ]);

    const languageModel = await buildLanguageModel(userId, conversation.provider, conversation.model);

    const systemPrompt = buildTutorSystemPrompt({
      mode: conversation.mode,
      learningStyle: memory?.learningStyle,
      weakTopics,
      citationsBlock: context.citationsBlock,
    });

    setup = { context, languageModel, systemPrompt };
  } catch (error) {
    console.error("Chat setup failed:", error);
    return new Response(friendlyErrorMessage(error, providerLabel), { status: 502 });
  }

  const { context, languageModel, systemPrompt } = setup;

  const result = streamText({
    model: languageModel,
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
    onError: ({ error }) => {
      console.error("Chat generation failed:", error);
    },
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    messageMetadata: () =>
      context.chunks.length > 0
        ? {
            citations: context.chunks.map((c, i) => ({
              index: i + 1,
              documentId: c.documentId,
              documentTitle: c.documentTitle,
            })),
          }
        : undefined,
    onFinish: async ({ messages: finalMessages }) => {
      const assistantMessage = [...finalMessages].reverse().find((m) => m.role === "assistant");
      if (!assistantMessage) return;

      await appendMessage({
        conversationId,
        role: "ASSISTANT",
        content: uiMessageText(assistantMessage),
        citations:
          context.chunks.length > 0
            ? context.chunks.map((c, i) => ({
                index: i + 1,
                documentId: c.documentId,
                documentTitle: c.documentTitle,
              }))
            : undefined,
      });
    },
  });
}
