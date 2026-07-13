import { describe, expect, it } from "vitest";

import { chunkText, countTokens } from "@/lib/rag/chunk";

describe("countTokens", () => {
  it("counts tokens for plain text", () => {
    expect(countTokens("")).toBe(0);
    expect(countTokens("hello world")).toBeGreaterThan(0);
  });
});

describe("chunkText", () => {
  it("returns no chunks for empty input", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\n  ")).toEqual([]);
  });

  it("keeps a short document in a single chunk", () => {
    const chunks = chunkText("The mitochondria is the powerhouse of the cell.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toContain("mitochondria");
    expect(chunks[0].tokenCount).toBeGreaterThan(0);
  });

  it("splits a long document into multiple chunks", () => {
    const paragraph =
      "Photosynthesis converts light energy into chemical energy stored in glucose. ".repeat(80);
    const longDoc = Array.from({ length: 6 }, (_, i) => `${paragraph} Section ${i}.`).join(
      "\n\n",
    );

    const chunks = chunkText(longDoc);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeGreaterThan(0);
    }
  });

  it("overlaps content between consecutive chunks so context isn't lost at edges", () => {
    const paragraphs = Array.from(
      { length: 20 },
      (_, i) => `Paragraph ${i}: ${"word ".repeat(60)}`,
    );
    const chunks = chunkText(paragraphs.join("\n\n"));

    expect(chunks.length).toBeGreaterThan(1);
    // The tail of chunk N should reappear at the head of chunk N+1.
    const firstChunkTail = chunks[0].content.slice(-40);
    expect(chunks[1].content).toContain(firstChunkTail.trim().split(" ").slice(-3).join(" "));
  });

  it("hard-splits a single pathological paragraph with no sentence breaks", () => {
    const noPunctuation = "word ".repeat(2000).trim();
    const chunks = chunkText(noPunctuation);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.tokenCount).toBeLessThan(600);
    }
  });
});
