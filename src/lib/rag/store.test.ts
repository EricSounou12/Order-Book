import { describe, expect, it } from "vitest";

import { normalizeEmbeddingDimension } from "@/lib/rag/store";

describe("normalizeEmbeddingDimension", () => {
  it("leaves a vector unchanged when it already matches the target dimension", () => {
    const vector = [1, 2, 3];
    expect(normalizeEmbeddingDimension(vector, 3)).toEqual([1, 2, 3]);
  });

  it("zero-pads a shorter vector up to the target dimension", () => {
    const result = normalizeEmbeddingDimension([1, 2], 5);
    expect(result).toEqual([1, 2, 0, 0, 0]);
  });

  it("truncates a longer vector down to the target dimension", () => {
    const result = normalizeEmbeddingDimension([1, 2, 3, 4, 5], 3);
    expect(result).toEqual([1, 2, 3]);
  });

  it("defaults to the platform's target embedding dimension", () => {
    const result = normalizeEmbeddingDimension([1, 2, 3]);
    expect(result).toHaveLength(1536);
  });
});
