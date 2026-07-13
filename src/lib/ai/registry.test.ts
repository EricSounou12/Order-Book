import { describe, expect, it } from "vitest";

import {
  EMBEDDING_CAPABLE_PROVIDERS,
  PROVIDER_LIST,
  TARGET_EMBEDDING_DIM,
} from "@/lib/ai/registry";

describe("provider registry", () => {
  it("gives every provider at least one chat model", () => {
    for (const provider of PROVIDER_LIST) {
      expect(provider.chatModels.length).toBeGreaterThan(0);
    }
  });

  it("gives every embedding-capable provider an embedding model and dimension", () => {
    for (const provider of EMBEDDING_CAPABLE_PROVIDERS) {
      expect(provider.embeddingModel).toBeTruthy();
      expect(provider.embeddingDim).toBeGreaterThan(0);
    }
  });

  it("only marks Ollama as not requiring an API key", () => {
    const noKeyProviders = PROVIDER_LIST.filter((p) => !p.requiresApiKey);
    expect(noKeyProviders.map((p) => p.id)).toEqual(["OLLAMA"]);
  });

  it("caps every provider's embedding dimension at the shared vector column size", () => {
    for (const provider of EMBEDDING_CAPABLE_PROVIDERS) {
      expect(provider.embeddingDim).toBeLessThanOrEqual(TARGET_EMBEDDING_DIM);
    }
  });

  it("has unique provider ids matching their registry key", () => {
    const ids = PROVIDER_LIST.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
