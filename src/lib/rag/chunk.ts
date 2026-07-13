import { getEncoding } from "js-tiktoken";

const encoding = getEncoding("cl100k_base");

export function countTokens(text: string): number {
  return encoding.encode(text).length;
}

export type TextChunk = {
  content: string;
  tokenCount: number;
};

const TARGET_CHUNK_TOKENS = 400;
const CHUNK_OVERLAP_TOKENS = 60;

/**
 * Splits on paragraph boundaries first, then sentence boundaries, packing
 * pieces into ~400-token chunks with a sliding overlap so retrieval doesn't
 * lose context at chunk edges. Falls back to a hard token-window split for
 * pathological single-paragraph documents (e.g. minified code, CSV rows).
 */
export function chunkText(text: string): TextChunk[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units = paragraphs.flatMap((paragraph) =>
    countTokens(paragraph) > TARGET_CHUNK_TOKENS * 1.5
      ? splitBySentence(paragraph).flatMap((sentence) =>
          countTokens(sentence) > TARGET_CHUNK_TOKENS * 1.5
            ? splitByWordWindow(sentence)
            : [sentence],
        )
      : [paragraph],
  );

  const chunks: TextChunk[] = [];
  let current: string[] = [];
  let currentTokens = 0;

  for (const unit of units) {
    const unitTokens = countTokens(unit);

    if (currentTokens + unitTokens > TARGET_CHUNK_TOKENS && current.length > 0) {
      chunks.push(finalize(current));
      current = overlapTail(current, CHUNK_OVERLAP_TOKENS);
      currentTokens = current.reduce((sum, u) => sum + countTokens(u), 0);
    }

    current.push(unit);
    currentTokens += unitTokens;
  }

  if (current.length > 0) {
    chunks.push(finalize(current));
  }

  return chunks;
}

function splitBySentence(paragraph: string): string[] {
  const sentences = paragraph.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [paragraph];
  return sentences.map((s) => s.trim()).filter(Boolean);
}

/**
 * Last-resort splitter for text with no sentence punctuation to key off of
 * (minified code, CSV rows, raw log dumps). Slices on whitespace into
 * roughly-token-sized windows so a single pathological line can't produce
 * one unbounded chunk.
 */
function splitByWordWindow(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [text];

  const windows: string[] = [];
  let window: string[] = [];
  let windowTokens = 0;

  for (const word of words) {
    const wordTokens = countTokens(word);
    if (windowTokens + wordTokens > TARGET_CHUNK_TOKENS && window.length > 0) {
      windows.push(window.join(" "));
      window = [];
      windowTokens = 0;
    }
    window.push(word);
    windowTokens += wordTokens;
  }
  if (window.length > 0) windows.push(window.join(" "));

  return windows;
}

/**
 * Carries the last `overlapTokens` worth of units into the next chunk. If
 * the single most recent unit already exceeds the overlap budget on its own
 * (e.g. a ~400-token word-window slice from splitByWordWindow), carrying it
 * whole would make every subsequent chunk balloon past the target — so in
 * that case we skip overlap for this boundary rather than including it.
 */
function overlapTail(units: string[], overlapTokens: number): string[] {
  const lastUnit = units[units.length - 1];
  if (lastUnit === undefined || countTokens(lastUnit) >= overlapTokens) return [];

  const tail: string[] = [];
  let tokens = 0;
  for (let i = units.length - 1; i >= 0 && tokens < overlapTokens; i--) {
    tail.unshift(units[i]);
    tokens += countTokens(units[i]);
  }
  return tail;
}

function finalize(units: string[]): TextChunk {
  const content = units.join("\n\n");
  return { content, tokenCount: countTokens(content) };
}
