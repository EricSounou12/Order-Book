"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AiProvider, AiTask } from "@prisma/client";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { deleteApiKey, saveApiKey } from "@/lib/ai/api-keys";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

const addApiKeySchema = z.object({
  provider: z.custom<AiProvider>(),
  apiKey: z.string().trim().min(8, "That doesn't look like a valid API key"),
  label: z.string().trim().optional(),
});

export async function addApiKeyAction(formData: FormData) {
  const userId = await requireUserId();
  const parsed = addApiKeySchema.parse({
    provider: formData.get("provider"),
    apiKey: formData.get("apiKey"),
    label: formData.get("label") || undefined,
  });

  await saveApiKey({ userId, ...parsed });
  revalidatePath("/app/settings");
}

export async function deleteApiKeyAction(id: string) {
  const userId = await requireUserId();
  await deleteApiKey(userId, id);
  revalidatePath("/app/settings");
}

const setPreferenceSchema = z.object({
  task: z.custom<AiTask>(),
  provider: z.custom<AiProvider>(),
  model: z.string().trim().min(1),
});

export async function setModelPreferenceAction(formData: FormData) {
  const userId = await requireUserId();
  const parsed = setPreferenceSchema.parse({
    task: formData.get("task"),
    provider: formData.get("provider"),
    model: formData.get("model"),
  });

  await prisma.modelTaskPreference.upsert({
    where: { userId_task: { userId, task: parsed.task } },
    create: { userId, ...parsed },
    update: { provider: parsed.provider, model: parsed.model },
  });
  revalidatePath("/app/settings");
}

export async function clearModelPreferenceAction(task: AiTask) {
  const userId = await requireUserId();
  await prisma.modelTaskPreference.deleteMany({ where: { userId, task } });
  revalidatePath("/app/settings");
}
