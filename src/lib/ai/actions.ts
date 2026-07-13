"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AiProvider, AiTask } from "@prisma/client";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { deleteApiKey, saveApiKey } from "@/lib/ai/api-keys";
import { PROVIDERS, TASK_LABELS } from "@/lib/ai/registry";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

/**
 * Like schema.parse, but surfaces the first issue as a plain Error so the
 * client toast shows the message instead of a JSON dump of Zod issues.
 */
function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(result.error.issues[0]?.message ?? "Invalid input");
  }
  return result.data;
}

const providerSchema = z.custom<AiProvider>(
  (v) => typeof v === "string" && v in PROVIDERS,
  "Unknown provider",
);

const taskSchema = z.custom<AiTask>(
  (v) => typeof v === "string" && v in TASK_LABELS,
  "Unknown task",
);

const addApiKeySchema = z.object({
  provider: providerSchema,
  apiKey: z.string().trim().min(8, "That doesn't look like a valid API key"),
  label: z.string().trim().optional(),
});

export async function addApiKeyAction(formData: FormData) {
  const userId = await requireUserId();
  const parsed = parseOrThrow(addApiKeySchema, {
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
  task: taskSchema,
  provider: providerSchema,
  model: z.string().trim().min(1, "Model is required"),
});

export async function setModelPreferenceAction(formData: FormData) {
  const userId = await requireUserId();
  const parsed = parseOrThrow(setPreferenceSchema, {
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
  const parsed = parseOrThrow(taskSchema, task);
  await prisma.modelTaskPreference.deleteMany({ where: { userId, task: parsed } });
  revalidatePath("/app/settings");
}
