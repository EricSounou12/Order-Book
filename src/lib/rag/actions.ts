"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { ingestDocument } from "@/lib/rag/ingest";
import { deleteStoredFile } from "@/lib/rag/storage";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

/** Documents render on both /app/workspace and /app/workspace/topics/[id]. */
function revalidateWorkspace() {
  revalidatePath("/app/workspace", "layout");
}

export async function deleteDocumentAction(id: string) {
  const userId = await requireUserId();
  const document = await prisma.document.findFirst({
    where: { id, userId },
    select: { storagePath: true },
  });
  if (!document) return;

  await prisma.document.deleteMany({ where: { id, userId } });
  if (document.storagePath) {
    await deleteStoredFile(document.storagePath);
  }
  revalidateWorkspace();
}

export async function retryIngestionAction(id: string) {
  const userId = await requireUserId();
  const document = await prisma.document.findFirst({ where: { id, userId } });
  if (!document) throw new Error("Document not found");

  // Flip back to PENDING immediately so the UI shows progress, then run the
  // (slow) pipeline after the response is sent — same shape as the upload route.
  await prisma.document.update({
    where: { id },
    data: { status: "PENDING", errorMessage: null },
  });
  after(() => ingestDocument(id));
  revalidateWorkspace();
}
