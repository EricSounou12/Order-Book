import type { AiProvider, AiTask } from "@prisma/client";

export type ChatModelInfo = {
  id: string;
  label: string;
  /** Rough cost tier, used to power the "cheap model for flashcards" style defaults. */
  tier: "free" | "cheap" | "balanced" | "premium";
  contextWindow: number;
  strengths: AiTask[];
};

export type ProviderInfo = {
  id: AiProvider;
  label: string;
  description: string;
  isLocal: boolean;
  requiresApiKey: boolean;
  apiKeyUrl?: string;
  supportsEmbeddings: boolean;
  embeddingModel?: string;
  embeddingDim?: number;
  chatModels: ChatModelInfo[];
};

/**
 * Static catalogue of every supported provider. Model lists are the
 * well-known current model ids for each provider as of this build; users can
 * still type a custom model id in Settings if a provider ships something
 * newer than this list.
 */
export const PROVIDERS: Record<AiProvider, ProviderInfo> = {
  OPENAI: {
    id: "OPENAI",
    label: "OpenAI",
    description: "GPT models. Strong all-rounder, best coding + tool use.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://platform.openai.com/api-keys",
    supportsEmbeddings: true,
    embeddingModel: "text-embedding-3-small",
    embeddingDim: 1536,
    chatModels: [
      { id: "gpt-4o-mini", label: "GPT-4o mini", tier: "cheap", contextWindow: 128000, strengths: ["FLASHCARDS", "SUMMARIZATION"] },
      { id: "gpt-4o", label: "GPT-4o", tier: "balanced", contextWindow: 128000, strengths: ["MATH", "CODING", "TUTOR"] },
      { id: "o3-mini", label: "o3-mini (reasoning)", tier: "premium", contextWindow: 200000, strengths: ["REASONING", "MATH"] },
    ],
  },
  ANTHROPIC: {
    id: "ANTHROPIC",
    label: "Anthropic (Claude)",
    description: "Claude models. Best long-context reasoning and writing.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://console.anthropic.com/settings/keys",
    supportsEmbeddings: false,
    chatModels: [
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", tier: "cheap", contextWindow: 200000, strengths: ["FLASHCARDS", "SUMMARIZATION"] },
      { id: "claude-sonnet-5", label: "Claude Sonnet 5", tier: "balanced", contextWindow: 200000, strengths: ["TUTOR", "REASONING", "CODING"] },
      { id: "claude-opus-4-8", label: "Claude Opus 4.8", tier: "premium", contextWindow: 200000, strengths: ["REASONING"] },
    ],
  },
  GOOGLE: {
    id: "GOOGLE",
    label: "Google Gemini",
    description: "Gemini models. Huge context window, strong multimodal.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://aistudio.google.com/apikey",
    supportsEmbeddings: true,
    embeddingModel: "text-embedding-004",
    embeddingDim: 768,
    chatModels: [
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", tier: "cheap", contextWindow: 1000000, strengths: ["FLASHCARDS", "SUMMARIZATION"] },
      { id: "gemini-2.0-pro", label: "Gemini 2.0 Pro", tier: "balanced", contextWindow: 2000000, strengths: ["CODING", "TUTOR"] },
    ],
  },
  OPENROUTER: {
    id: "OPENROUTER",
    label: "OpenRouter",
    description: "One key, hundreds of models routed to the best backend.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://openrouter.ai/keys",
    supportsEmbeddings: false,
    chatModels: [
      { id: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B", tier: "cheap", contextWindow: 128000, strengths: ["TUTOR"] },
      { id: "openai/gpt-4o", label: "GPT-4o (via OpenRouter)", tier: "balanced", contextWindow: 128000, strengths: ["CODING"] },
    ],
  },
  GROQ: {
    id: "GROQ",
    label: "Groq",
    description: "Ultra-low-latency inference on open models.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://console.groq.com/keys",
    supportsEmbeddings: false,
    chatModels: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B", tier: "cheap", contextWindow: 128000, strengths: ["FLASHCARDS", "TUTOR"] },
      { id: "deepseek-r1-distill-llama-70b", label: "DeepSeek R1 Distill 70B", tier: "balanced", contextWindow: 128000, strengths: ["REASONING", "MATH"] },
    ],
  },
  DEEPSEEK: {
    id: "DEEPSEEK",
    label: "DeepSeek",
    description: "Exceptional price-to-performance for reasoning and math.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://platform.deepseek.com/api_keys",
    supportsEmbeddings: false,
    chatModels: [
      { id: "deepseek-chat", label: "DeepSeek Chat (V3)", tier: "cheap", contextWindow: 64000, strengths: ["TUTOR", "SUMMARIZATION"] },
      { id: "deepseek-reasoner", label: "DeepSeek Reasoner (R1)", tier: "balanced", contextWindow: 64000, strengths: ["REASONING", "MATH", "CODING"] },
    ],
  },
  TOGETHER: {
    id: "TOGETHER",
    label: "Together AI",
    description: "Fast hosted inference for open models, plus embeddings.",
    isLocal: false,
    requiresApiKey: true,
    apiKeyUrl: "https://api.together.ai/settings/api-keys",
    supportsEmbeddings: true,
    embeddingModel: "BAAI/bge-large-en-v1.5",
    embeddingDim: 1024,
    chatModels: [
      { id: "Qwen/Qwen2.5-72B-Instruct-Turbo", label: "Qwen 2.5 72B", tier: "cheap", contextWindow: 32000, strengths: ["TUTOR", "CODING"] },
      { id: "meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo", label: "Llama 3.1 405B", tier: "premium", contextWindow: 128000, strengths: ["REASONING"] },
    ],
  },
  OLLAMA: {
    id: "OLLAMA",
    label: "Local (Ollama)",
    description: "Free, private, offline. Runs open models on your machine.",
    isLocal: true,
    requiresApiKey: false,
    supportsEmbeddings: true,
    embeddingModel: "nomic-embed-text",
    embeddingDim: 768,
    chatModels: [
      { id: "llama3.1", label: "Llama 3.1 8B", tier: "free", contextWindow: 128000, strengths: ["TUTOR", "FLASHCARDS"] },
      { id: "qwen2.5", label: "Qwen 2.5 7B", tier: "free", contextWindow: 32000, strengths: ["CODING", "MATH"] },
      { id: "mistral", label: "Mistral 7B", tier: "free", contextWindow: 32000, strengths: ["SUMMARIZATION"] },
      { id: "gemma2", label: "Gemma 2 9B", tier: "free", contextWindow: 8000, strengths: ["TUTOR"] },
      { id: "phi3.5", label: "Phi 3.5", tier: "free", contextWindow: 128000, strengths: ["REASONING"] },
      { id: "deepseek-r1", label: "DeepSeek R1 (distilled)", tier: "free", contextWindow: 32000, strengths: ["REASONING", "MATH"] },
    ],
  },
};

export const PROVIDER_LIST = Object.values(PROVIDERS);

export const EMBEDDING_CAPABLE_PROVIDERS = PROVIDER_LIST.filter(
  (p) => p.supportsEmbeddings,
);

/** The fixed dimensionality of the `document_chunks.embedding` column. */
export const TARGET_EMBEDDING_DIM = 1536;

export const TASK_LABELS: Record<AiTask, string> = {
  TUTOR: "Tutor conversations",
  FLASHCARDS: "Flashcard generation",
  REASONING: "Deep reasoning",
  MATH: "Math",
  CODING: "Coding",
  SUMMARIZATION: "Summaries & study guides",
  EMBEDDING: "Document embeddings (RAG)",
};

export function getProvider(id: AiProvider): ProviderInfo {
  return PROVIDERS[id];
}
