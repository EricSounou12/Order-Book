import {
  APICallError,
  RetryError,
  convertToModelMessages,
  streamText,
  type UIMessage,
} from "ai";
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
  // embed/generate calls are retried internally; the interesting error is the last one.
  if (RetryError.isInstance(error)) {
    error = error.lastError;
  }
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
    // Retrying a failed generation re-sends the same user message — don't
    // persist it twice.
    const lastPersisted = await prisma.message.findFirst({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      select: { role: true, content: true },
    });
    const isRetryOfLastMessage =
      lastPersisted?.role === "USER" && lastPersisted.content === query;

    if (!isRetryOfLastMessage) {
      await appendMessage({ conversationId, role: "USER", content: query });
      await maybeTitleConversation(conversationId, query);
      await touchStudyStreak(userId);
    }
  }

  const providerLabel = getProvider(conversation.provider).label;

  let setup;
  try {
    // Only run retrieval when there's actually indexed material to search —
    // otherwise a chat-only provider setup (e.g. an Anthropic key with no
    // reachable embedding provider) would fail on the embedding call even
    // though the conversation itself needs no retrieval.
    const hasIndexedMaterial =
      !!query &&
      (await prisma.document.count({
        where: {
          userId,
          status: "READY",
          ...(conversation.topicId ? { topicId: conversation.topicId } : {}),
        },
      })) > 0;

    const [context, memory, weakTopics] = await Promise.all([
      hasIndexedMaterial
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
    // Without this, streaming errors reach the client as an opaque
    // "An error occurred" — surface the same friendly message the setup
    // failure path uses.
    onError: (error) => friendlyErrorMessage(error, providerLabel),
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

      // A failed generation still finishes with an assistant message that
      // has no text (just an error part) — don't persist empty turns, or
      // retries would see them as real history.
      const content = uiMessageText(assistantMessage);
      if (!content.trim()) return;

      await appendMessage({
        conversationId,
        role: "ASSISTANT",
        content,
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
