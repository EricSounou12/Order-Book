import { prisma } from "@/lib/db/prisma";
import { extractText } from "@/lib/rag/extract";
import { chunkText } from "@/lib/rag/chunk";
import { insertDocumentChunk } from "@/lib/rag/store";
import { resolveEmbeddingModel } from "@/lib/ai/get-model";
import { embedMany } from "ai";

const EMBED_BATCH_SIZE = 32;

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

    const { embeddingModel } = await resolveEmbeddingModel(document.userId);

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
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Ingestion failed",
      },
    });
  }
}

async function readStoredFile(storagePath: string): Promise<Buffer> {
  const { readFile } = await import("node:fs/promises");
  return readFile(storagePath);
}
