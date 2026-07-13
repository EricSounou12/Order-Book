import { embed } from "ai";

import { resolveEmbeddingModel } from "@/lib/ai/get-model";
import { searchSimilarChunks, type ChunkSearchResult } from "@/lib/rag/store";

export type RetrievedContext = {
  chunks: ChunkSearchResult[];
  citationsBlock: string;
};

/**
 * Embeds `query` with the user's configured embedding model and returns the
 * most relevant chunks for it, formatted as a citation block the tutor's
 * system prompt can quote from directly.
 */
export async function retrieveContext(params: {
  userId: string;
  query: string;
  topicId?: string;
  limit?: number;
}): Promise<RetrievedContext> {
  const { userId, query, topicId, limit = 8 } = params;

  const { embeddingModel } = await resolveEmbeddingModel(userId);
  const { embedding } = await embed({ model: embeddingModel, value: query });

  const chunks = await searchSimilarChunks({
    userId,
    queryEmbedding: embedding,
    topicId,
    limit,
  });

  if (chunks.length === 0) {
    return { chunks, citationsBlock: "" };
  }

  const citationsBlock = chunks
    .map(
      (chunk, i) =>
        `[${i + 1}] ${chunk.documentTitle} (chunk ${chunk.chunkIndex + 1})\n${chunk.content}`,
    )
    .join("\n\n---\n\n");

  return { chunks, citationsBlock };
}
