import type { AiProvider } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { decryptSecret, encryptSecret, lastFour } from "@/lib/crypto/secrets";

export type ApiKeySummary = {
  id: string;
  provider: AiProvider;
  label: string | null;
  lastFour: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export async function listApiKeys(userId: string): Promise<ApiKeySummary[]> {
  const keys = await prisma.apiKey.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      provider: true,
      label: true,
      lastFour: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });
  return keys;
}

export async function saveApiKey(params: {
  userId: string;
  provider: AiProvider;
  apiKey: string;
  label?: string;
}): Promise<ApiKeySummary> {
  const { userId, provider, apiKey, label } = params;
  const encrypted = encryptSecret(apiKey);

  const saved = await prisma.apiKey.upsert({
    where: {
      userId_provider_label: {
        userId,
        provider,
        label: label ?? "",
      },
    },
    create: {
      userId,
      provider,
      label: label ?? "",
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      lastFour: lastFour(apiKey),
    },
    update: {
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      lastFour: lastFour(apiKey),
    },
    select: {
      id: true,
      provider: true,
      label: true,
      lastFour: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });

  return saved;
}

export async function deleteApiKey(userId: string, keyId: string): Promise<void> {
  await prisma.apiKey.deleteMany({ where: { id: keyId, userId } });
}

/** Decrypts and returns the raw key for a provider. Throws if none is stored. */
export async function getDecryptedApiKey(
  userId: string,
  provider: AiProvider,
  label?: string,
): Promise<string> {
  const record = await prisma.apiKey.findFirst({
    where: { userId, provider, label: label ?? "" },
  });

  if (!record) {
    throw new Error(`No API key stored for ${provider}`);
  }

  void prisma.apiKey
    .update({ where: { id: record.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  return decryptSecret({
    ciphertext: record.ciphertext,
    iv: record.iv,
    authTag: record.authTag,
  });
}

export async function hasApiKey(userId: string, provider: AiProvider): Promise<boolean> {
  const count = await prisma.apiKey.count({ where: { userId, provider } });
  return count > 0;
}
