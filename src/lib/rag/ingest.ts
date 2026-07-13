import { prisma } from "@/lib/db/prisma";
import { extractText } from "@/lib/rag/extract";
import { chunkText } from "@/lib/rag/chunk";
import { insertDocumentChunk } from "@/lib/rag/store";
import { resolveEmbeddingModel } from "@/lib/ai/get-model";
import { getProvider } from "@/lib/ai/registry";
import { APICallError, RetryError, embedMany } from "ai";
import type { AiProvider } from "@prisma/client";

const EMBED_BATCH_SIZE = 32;

/**
 * Turns raw embedding-call failures into a message the student can act on.
 * `provider` is only known once resolveEmbeddingModel has run.
 */
function friendlyIngestionError(error: unknown, provider?: AiProvider): string {
  if (RetryError.isInstance(error)) {
    error = error.lastError;
  }

  if (APICallError.isInstance(error)) {
    const label = provider ? getProvider(provider).label : "The embedding provider";
    if (error.statusCode === 401 || error.statusCode === 403) {
      return `${label} rejected the embedding request — check that your API key in Settings is valid, then retry.`;
    }
    if (error.statusCode === 429) {
      return `${label} rate-limited the embedding request. Wait a moment and retry.`;
    }
    if (provider === "OLLAMA") {
      return "Couldn't reach Ollama to generate embeddings. Start Ollama (or add an API key for an embedding-capable provider in Settings), then retry.";
    }
    return `${label} couldn't be reached (${error.statusCode ?? "network error"}). Check your connection or provider settings, then retry.`;
  }

  return error instanceof Error ? error.message : "Ingestion failed";
}

/**
 * Runs the full extract -> chunk -> embed -> store pipeline for a document,
 * updating its status as it progresses so the UI can show live progress.
 * Designed to be invoked from `after()` so the upload request itself returns
 * immediately.
 */
export async function ingestDocument(documentId: string): Promise<void> {
  const document = await prisma.document.findUniqueOrThrow({
    where: { id: documentId },
  });

  let embeddingProvider: AiProvider | undefined;

  try {
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "EXTRACTING", errorMessage: null },
    });

    const text = await extractText({
      sourceType: document.sourceType,
      buffer: document.storagePath
        ? await readStoredFile(document.storagePath)
        : undefined,
      text: document.extractedText ?? undefined,
      url: document.sourceUrl ?? undefined,
    });

    if (!text.trim()) {
      throw new Error("No extractable text was found in this document.");
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "CHUNKING", extractedText: text },
    });

    const chunks = chunkText(text);
    if (chunks.length === 0) {
      throw new Error("Document produced no chunks after splitting.");
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "EMBEDDING" },
    });

    const { embeddingModel, provider } = await resolveEmbeddingModel(document.userId);
    embeddingProvider = provider;

    for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
      const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);
      const { embeddings } = await embedMany({
        model: embeddingModel,
        values: batch.map((c) => c.content),
      });

      await Promise.all(
        batch.map((chunk, idx) =>
          insertDocumentChunk({
            documentId,
            userId: document.userId,
            chunkIndex: i + idx,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
            embedding: embeddings[idx],
          }),
        ),
      );
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "READY" },
    });
  } catch (error) {
    console.error(`Ingestion failed for document ${documentId}:`, error);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "FAILED",
        errorMessage: friendlyIngestionError(error, embeddingProvider),
      },
    });
  }
}

async function readStoredFile(storagePath: string): Promise<Buffer> {
  const { readFile } = await import("node:fs/promises");
  return readFile(storagePath);
}
