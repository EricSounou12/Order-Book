"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { deleteStoredFile } from "@/lib/rag/storage";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated");
  }
  return session.user.id;
}

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(120, "Name must be 120 characters or fewer");

function requiredField(formData: FormData, key: string): string {
  const parsed = nameSchema.safeParse(formData.get(key));
  if (!parsed.success) {
    // A plain Error (not the raw ZodError) so the client toast shows the
    // message instead of a JSON dump of Zod issues.
    throw new Error(key === "name" ? parsed.error.issues[0].message : "Invalid request");
  }
  return parsed.data;
}

/**
 * Documents hang off topics via `onDelete: SetNull`, so deleting a topic (or
 * any ancestor) would otherwise strand its documents: no longer listed
 * anywhere in the UI, but still on disk, still in the database, and still
 * feeding retrieval in general conversations. Delete them — rows and stored
 * files — together with the entity that owned them.
 */
async function deleteDocumentsWhere(where: Prisma.DocumentWhereInput): Promise<void> {
  const documents = await prisma.document.findMany({
    where,
    select: { id: true, storagePath: true },
  });
  if (documents.length === 0) return;

  await prisma.document.deleteMany({
    where: { id: { in: documents.map((d) => d.id) } },
  });
  await Promise.all(
    documents
      .filter((d) => d.storagePath)
      .map((d) => deleteStoredFile(d.storagePath!)),
  );
}

export async function createSemesterAction(formData: FormData) {
  const userId = await requireUserId();
  const name = requiredField(formData, "name");
  await prisma.semester.create({ data: { userId, name } });
  revalidatePath("/app/workspace");
}

export async function createCourseAction(formData: FormData) {
  const userId = await requireUserId();
  const semesterId = requiredField(formData, "semesterId");
  const name = requiredField(formData, "name");
  const code = (formData.get("code") as string | null)?.trim() || null;

  const semester = await prisma.semester.findFirst({
    where: { id: semesterId, userId },
  });
  if (!semester) throw new Error("Semester not found");

  await prisma.course.create({ data: { semesterId, name, code } });
  revalidatePath("/app/workspace");
}

export async function createNotebookAction(formData: FormData) {
  const userId = await requireUserId();
  const courseId = requiredField(formData, "courseId");
  const name = requiredField(formData, "name");

  const course = await prisma.course.findFirst({
    where: { id: courseId, semester: { userId } },
  });
  if (!course) throw new Error("Course not found");

  await prisma.notebook.create({ data: { courseId, name } });
  revalidatePath("/app/workspace");
}

export async function createTopicAction(formData: FormData) {
  const userId = await requireUserId();
  const notebookId = requiredField(formData, "notebookId");
  const name = requiredField(formData, "name");

  const notebook = await prisma.notebook.findFirst({
    where: { id: notebookId, course: { semester: { userId } } },
  });
  if (!notebook) throw new Error("Notebook not found");

  await prisma.topic.create({ data: { notebookId, name } });
  revalidatePath("/app/workspace");
}

export async function deleteSemesterAction(id: string) {
  const userId = await requireUserId();
  await deleteDocumentsWhere({
    userId,
    topic: { notebook: { course: { semester: { id, userId } } } },
  });
  await prisma.semester.deleteMany({ where: { id, userId } });
  revalidatePath("/app/workspace");
}

export async function deleteCourseAction(id: string) {
  const userId = await requireUserId();
  await deleteDocumentsWhere({
    userId,
    topic: { notebook: { course: { id, semester: { userId } } } },
  });
  await prisma.course.deleteMany({ where: { id, semester: { userId } } });
  revalidatePath("/app/workspace");
}

export async function deleteNotebookAction(id: string) {
  const userId = await requireUserId();
  await deleteDocumentsWhere({
    userId,
    topic: { notebook: { id, course: { semester: { userId } } } },
  });
  await prisma.notebook.deleteMany({
    where: { id, course: { semester: { userId } } },
  });
  revalidatePath("/app/workspace");
}

export async function deleteTopicAction(id: string) {
  const userId = await requireUserId();
  await deleteDocumentsWhere({
    userId,
    topic: { id, notebook: { course: { semester: { userId } } } },
  });
  await prisma.topic.deleteMany({
    where: { id, notebook: { course: { semester: { userId } } } },
  });
  revalidatePath("/app/workspace");
}
