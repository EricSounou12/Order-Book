"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { ingestDocument } from "@/lib/rag/ingest";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

export async function deleteDocumentAction(id: string) {
  const userId = await requireUserId();
  await prisma.document.deleteMany({ where: { id, userId } });
  revalidatePath("/app/workspace");
}

export async function retryIngestionAction(id: string) {
  const userId = await requireUserId();
  const document = await prisma.document.findFirst({ where: { id, userId } });
  if (!document) throw new Error("Document not found");
  await ingestDocument(id);
  revalidatePath("/app/workspace");
}
