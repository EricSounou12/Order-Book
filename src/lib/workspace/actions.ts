"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated");
  }
  return session.user.id;
}

const nameSchema = z.string().trim().min(1).max(120);

function requiredField(formData: FormData, key: string): string {
  return nameSchema.parse(formData.get(key));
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
  await prisma.semester.deleteMany({ where: { id, userId } });
  revalidatePath("/app/workspace");
}

export async function deleteCourseAction(id: string) {
  const userId = await requireUserId();
  await prisma.course.deleteMany({ where: { id, semester: { userId } } });
  revalidatePath("/app/workspace");
}

export async function deleteNotebookAction(id: string) {
  const userId = await requireUserId();
  await prisma.notebook.deleteMany({
    where: { id, course: { semester: { userId } } },
  });
  revalidatePath("/app/workspace");
}

export async function deleteTopicAction(id: string) {
  const userId = await requireUserId();
  await prisma.topic.deleteMany({
    where: { id, notebook: { course: { semester: { userId } } } },
  });
  revalidatePath("/app/workspace");
}
