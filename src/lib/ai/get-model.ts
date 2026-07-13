import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { AiProvider, AiTask } from "@prisma/client";
import type { EmbeddingModel, LanguageModel } from "ai";

import { prisma } from "@/lib/db/prisma";
import { getDecryptedApiKey, hasApiKey } from "@/lib/ai/api-keys";
import { getOllamaBaseUrl } from "@/lib/ai/ollama";
import { EMBEDDING_CAPABLE_PROVIDERS, PROVIDERS } from "@/lib/ai/registry";

export type ResolvedModel = {
  provider: AiProvider;
  model: string;
  languageModel: LanguageModel;
  isLocal: boolean;
};

/**
 * Builds an AI SDK LanguageModel for a given provider + model id, wiring in
 * the user's decrypted API key (premium providers) or the local Ollama
 * endpoint (free mode). This is the single choke point every chat/embedding
 * call goes through, so provider support only needs to be added once here.
 */
export async function buildLanguageModel(
  userId: string,
  provider: AiProvider,
  model: string,
): Promise<LanguageModel> {
  switch (provider) {
    case "OPENAI": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createOpenAI({ apiKey })(model);
    }
    case "ANTHROPIC": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createAnthropic({ apiKey })(model);
    }
    case "GOOGLE": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createGoogle({ apiKey })(model);
    }
    case "OPENROUTER": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createOpenAICompatible({
        name: "openrouter",
        baseURL: "https://openrouter.ai/api/v1",
        apiKey,
      })(model);
    }
    case "GROQ": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createOpenAICompatible({
        name: "groq",
        baseURL: "https://api.groq.com/openai/v1",
        apiKey,
      })(model);
    }
    case "DEEPSEEK": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createOpenAICompatible({
        name: "deepseek",
        baseURL: "https://api.deepseek.com/v1",
        apiKey,
      })(model);
    }
    case "TOGETHER": {
      const apiKey = await getDecryptedApiKey(userId, provider);
      return createOpenAICompatible({
        name: "together",
        baseURL: "https://api.together.xyz/v1",
        apiKey,
      })(model);
    }
    case "OLLAMA": {
      return createOpenAICompatible({
        name: "ollama",
        baseURL: `${getOllamaBaseUrl()}/v1`,
        apiKey: "ollama",
      })(model);
    }
    default: {
      const exhaustiveCheck: never = provider;
      throw new Error(`Unsupported provider: ${exhaustiveCheck}`);
    }
  }
}

/**
 * Picks the best available provider/model for a task, in priority order:
 * 1. The user's explicit per-task preference (Settings > Model routing).
 * 2. Any premium provider the user has an API key for, using that
 *    provider's recommended model for the task's strength.
 * 3. Local Ollama, if the daemon is reachable — this is what makes "free
 *    mode" work with zero configuration.
 */
export async function resolveModelForTask(
  userId: string,
  task: AiTask,
): Promise<ResolvedModel> {
  const preference = await prisma.modelTaskPreference.findUnique({
    where: { userId_task: { userId, task } },
  });

  if (preference) {
    const languageModel = await buildLanguageModel(
      userId,
      preference.provider,
      preference.model,
    );
    return {
      provider: preference.provider,
      model: preference.model,
      languageModel,
      isLocal: PROVIDERS[preference.provider].isLocal,
    };
  }

  for (const providerInfo of Object.values(PROVIDERS)) {
    if (providerInfo.isLocal) continue;
    if (!(await hasApiKey(userId, providerInfo.id))) continue;

    const candidate =
      providerInfo.chatModels.find((m) => m.strengths.includes(task)) ??
      providerInfo.chatModels[0];
    if (!candidate) continue;

    const languageModel = await buildLanguageModel(userId, providerInfo.id, candidate.id);
    return {
      provider: providerInfo.id,
      model: candidate.id,
      languageModel,
      isLocal: false,
    };
  }

  const ollama = PROVIDERS.OLLAMA;
  const fallbackModel =
    ollama.chatModels.find((m) => m.strengths.includes(task)) ?? ollama.chatModels[0];
  const languageModel = await buildLanguageModel(userId, "OLLAMA", fallbackModel.id);

  return {
    provider: "OLLAMA",
    model: fallbackModel.id,
    languageModel,
    isLocal: true,
  };
}

export type ResolvedEmbeddingModel = {
  provider: AiProvider;
  model: string;
  dim: number;
  embeddingModel: EmbeddingModel;
};

function buildEmbeddingModel(
  userId: string,
  provider: AiProvider,
  model: string,
): Promise<EmbeddingModel> {
  switch (provider) {
    case "OPENAI":
      return getDecryptedApiKey(userId, provider).then(
        (apiKey) => createOpenAI({ apiKey }).embedding(model) as EmbeddingModel,
      );
    case "GOOGLE":
      return getDecryptedApiKey(userId, provider).then(
        (apiKey) => createGoogle({ apiKey }).textEmbeddingModel(model) as EmbeddingModel,
      );
    case "TOGETHER":
      return getDecryptedApiKey(userId, provider).then((apiKey) =>
        createOpenAICompatible({
          name: "together",
          baseURL: "https://api.together.xyz/v1",
          apiKey,
        }).embeddingModel(model),
      );
    case "OLLAMA":
      return Promise.resolve(
        createOpenAICompatible({
          name: "ollama",
          baseURL: `${getOllamaBaseUrl()}/v1`,
          apiKey: "ollama",
        }).embeddingModel(model),
      );
    default:
      throw new Error(`${provider} does not support embeddings`);
  }
}

/**
 * Same fallback order as resolveModelForTask, restricted to providers that
 * actually expose an embeddings endpoint. This is what the RAG pipeline
 * calls to embed both document chunks and search queries — always the same
 * provider/model per user, since embeddings from different models are not
 * comparable in vector search.
 */
export async function resolveEmbeddingModel(userId: string): Promise<ResolvedEmbeddingModel> {
  const preference = await prisma.modelTaskPreference.findUnique({
    where: { userId_task: { userId, task: "EMBEDDING" } },
  });

  if (preference) {
    const info = PROVIDERS[preference.provider];
    const embeddingModel = await buildEmbeddingModel(userId, preference.provider, preference.model);
    return {
      provider: preference.provider,
      model: preference.model,
      dim: info.embeddingDim ?? 1536,
      embeddingModel,
    };
  }

  for (const info of EMBEDDING_CAPABLE_PROVIDERS) {
    if (info.isLocal) continue;
    if (!(await hasApiKey(userId, info.id))) continue;

    const embeddingModel = await buildEmbeddingModel(userId, info.id, info.embeddingModel!);
    return {
      provider: info.id,
      model: info.embeddingModel!,
      dim: info.embeddingDim ?? 1536,
      embeddingModel,
    };
  }

  const ollama = PROVIDERS.OLLAMA;
  const embeddingModel = await buildEmbeddingModel(userId, "OLLAMA", ollama.embeddingModel!);
  return {
    provider: "OLLAMA",
    model: ollama.embeddingModel!,
    dim: ollama.embeddingDim ?? 768,
    embeddingModel,
  };
}
