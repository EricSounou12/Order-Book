import type { DocumentSourceType } from "@prisma/client";

import { safeFetch } from "@/lib/rag/url-safety";

export type ExtractInput = {
  sourceType: DocumentSourceType;
  buffer?: Buffer;
  text?: string;
  url?: string;
};

function extractPlainText(text?: string, buffer?: Buffer): string {
  if (text) return text;
  if (buffer) return buffer.toString("utf8");
  throw new Error("No text content provided");
}

export async function extractText(input: ExtractInput): Promise<string> {
  const { sourceType, buffer, text, url } = input;

  switch (sourceType) {
    case "TEXT":
    case "MARKDOWN":
    case "CSV":
    case "CODE":
    case "AUDIO_TRANSCRIPT":
    case "VIDEO_TRANSCRIPT":
      return extractPlainText(text, buffer);
    case "PDF":
      return extractPdf(requireBuffer(buffer));
    case "DOCX":
      return extractDocx(requireBuffer(buffer));
    case "PPTX":
      return extractPptx(requireBuffer(buffer));
    case "IMAGE":
      return extractImage(requireBuffer(buffer));
    case "URL":
    case "YOUTUBE":
      if (text) return text;
      if (url) return extractUrl(url);
      throw new Error("No URL or pasted transcript provided");
    default: {
      const exhaustiveCheck: never = sourceType;
      throw new Error(`Unsupported source type: ${exhaustiveCheck}`);
    }
  }
}

function requireBuffer(buffer?: Buffer): Buffer {
  if (!buffer) throw new Error("No file content provided");
  return buffer;
}

async function extractPdf(buffer: Buffer): Promise<string> {
  const pdfParse = (await import("pdf-parse")).default;
  const data = await pdfParse(buffer);
  return data.text;
}

async function extractDocx(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer });
  return value;
}

/** PPTX is a zip of slide XML; pull text out of every <a:t> run. */
async function extractPptx(buffer: Buffer): Promise<string> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buffer);

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml/)?.[1] ?? 0);
      const numB = Number(b.match(/slide(\d+)\.xml/)?.[1] ?? 0);
      return numA - numB;
    });

  const slideTexts: string[] = [];
  for (const fileName of slideFiles) {
    const xml = await zip.files[fileName].async("text");
    const runs = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    slideTexts.push(runs.join(" "));
  }

  return slideTexts.join("\n\n");
}

const OCR_TIMEOUT_MS = 60000;

/**
 * tesseract.js's worker thread doesn't always reject its promise cleanly on
 * internal failure (e.g. a network error fetching language data) — left
 * unbounded, that leaves the document stuck in "Extracting" forever. Race
 * against a timeout so this always resolves one way or the other; the
 * process-level crash risk from an uncaught worker error is separately
 * handled in src/instrumentation.ts.
 */
async function extractImage(buffer: Buffer): Promise<string> {
  const { createWorker } = await import("tesseract.js");

  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  try {
    const text = await withTimeout(
      async () => {
        worker = await createWorker("eng");
        const {
          data: { text },
        } = await worker.recognize(buffer);
        return text;
      },
      OCR_TIMEOUT_MS,
      `Text extraction (OCR) timed out after ${Math.round(OCR_TIMEOUT_MS / 1000)}s — retry, or add the content as pasted text instead.`,
    );
    return text;
  } finally {
    await worker?.terminate().catch(() => {});
  }
}

async function withTimeout<T>(
  fn: () => Promise<T>,
  ms: number,
  message = `Timed out after ${Math.round(ms / 1000)}s`,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([fn(), timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

async function extractUrl(url: string): Promise<string> {
  const res = await safeFetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const html = await res.text();
  return stripHtml(html);
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|br|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
