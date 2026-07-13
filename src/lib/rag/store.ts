import { randomUUID } from "node:crypto";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { TARGET_EMBEDDING_DIM } from "@/lib/ai/registry";

/**
 * The `document_chunks.embedding` column is fixed at vector(1536) so every
 * user's chunks live in one comparably-indexed column regardless of which
 * embedding provider produced them. Embeddings from different models are
 * never numerically comparable anyway (each model has different index
 * dimension AND different semantics per axis) — a user only ever gets
 * meaningful retrieval when their whole corpus was embedded with the same
 * model, which resolveEmbeddingModel() guarantees per-user. This resize is
 * just what lets a 768-dim local embedding and a 1536-dim OpenAI embedding
 * share one column instead of forcing a schema migration per provider.
 */
export function normalizeEmbeddingDimension(
  vector: number[],
  targetDim: number = TARGET_EMBEDDING_DIM,
): number[] {
  if (vector.length === targetDim) return vector;
  if (vector.length > targetDim) return vector.slice(0, targetDim);
  return [...vector, ...new Array(targetDim - vector.length).fill(0)];
}

function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}

export async function insertDocumentChunk(params: {
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  embedding: number[];
}): Promise<string> {
  const id = randomUUID();
  const literal = toVectorLiteral(normalizeEmbeddingDimension(params.embedding));

  await prisma.$executeRaw`
    INSERT INTO document_chunks (id, "documentId", "userId", "chunkIndex", content, "tokenCount", embedding, "createdAt")
    VALUES (${id}, ${params.documentId}, ${params.userId}, ${params.chunkIndex}, ${params.content}, ${params.tokenCount}, ${literal}::vector, now())
  `;

  return id;
}

export type ChunkSearchResult = {
  id: string;
  documentId: string;
  documentTitle: string;
  content: string;
  chunkIndex: number;
  similarity: number;
};

/**
 * Cosine-similarity nearest-neighbor search over a user's chunks, optionally
 * scoped to one topic. `<=>` is pgvector's cosine distance operator
 * (0 = identical, 2 = opposite); we convert to a 0..1 similarity score.
 */
export async function searchSimilarChunks(params: {
  userId: string;
  queryEmbedding: number[];
  topicId?: string;
  documentIds?: string[];
  limit?: number;
}): Promise<ChunkSearchResult[]> {
  const { userId, queryEmbedding, topicId, documentIds, limit = 8 } = params;
  const literal = toVectorLiteral(normalizeEmbeddingDimension(queryEmbedding));

  const topicFilter = topicId ? Prisma.sql`AND d."topicId" = ${topicId}` : Prisma.empty;
  const documentFilter =
    documentIds && documentIds.length > 0
      ? Prisma.sql`AND dc."documentId" = ANY(${documentIds})`
      : Prisma.empty;

  const rows = await prisma.$queryRaw<
    {
      id: string;
      documentId: string;
      documentTitle: string;
      content: string;
      chunkIndex: number;
      distance: number;
    }[]
  >(Prisma.sql`
    SELECT dc.id, dc."documentId", d.title as "documentTitle", dc.content, dc."chunkIndex",
           dc.embedding <=> ${literal}::vector AS distance
    FROM document_chunks dc
    JOIN documents d ON d.id = dc."documentId"
    WHERE dc."userId" = ${userId}
      AND d.status = 'READY'
      ${topicFilter}
      ${documentFilter}
    ORDER BY distance ASC
    LIMIT ${limit}
  `);

  return rows.map((row) => ({
    id: row.id,
    documentId: row.documentId,
    documentTitle: row.documentTitle,
    content: row.content,
    chunkIndex: row.chunkIndex,
    similarity: 1 - row.distance / 2,
  }));
}
