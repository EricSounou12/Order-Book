import { NextResponse, after } from "next/server";
import type { DocumentSourceType } from "@prisma/client";

import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { saveUploadedFile } from "@/lib/rag/storage";
import { ingestDocument } from "@/lib/rag/ingest";

const EXTENSION_SOURCE_TYPE: Record<string, DocumentSourceType> = {
  pdf: "PDF",
  docx: "DOCX",
  pptx: "PPTX",
  png: "IMAGE",
  jpg: "IMAGE",
  jpeg: "IMAGE",
  webp: "IMAGE",
  gif: "IMAGE",
  txt: "TEXT",
  md: "MARKDOWN",
  markdown: "MARKDOWN",
  csv: "CSV",
  js: "CODE",
  ts: "CODE",
  tsx: "CODE",
  jsx: "CODE",
  py: "CODE",
  java: "CODE",
  c: "CODE",
  cpp: "CODE",
  go: "CODE",
  rs: "CODE",
  rb: "CODE",
  php: "CODE",
  html: "CODE",
  css: "CODE",
  json: "CODE",
  yaml: "CODE",
  yml: "CODE",
  sql: "CODE",
};

function inferSourceType(fileName: string, mimeType: string): DocumentSourceType {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const byExtension = EXTENSION_SOURCE_TYPE[ext];
  if (byExtension) return byExtension;
  // Camera captures and some mobile pickers hand over files with no (or an
  // unmapped) extension — fall back to the MIME type before assuming plain
  // text, so a photo never gets its raw bytes indexed as UTF-8.
  if (mimeType.startsWith("image/")) return "IMAGE";
  if (mimeType === "application/pdf") return "PDF";
  return "TEXT";
}

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;

  const formData = await request.formData();
  const topicId = (formData.get("topicId") as string | null) || null;
  const providedTitle = (formData.get("title") as string | null)?.trim();
  const file = formData.get("file") as File | null;
  const url = (formData.get("url") as string | null)?.trim();
  const pastedText = (formData.get("text") as string | null)?.trim();

  if (topicId) {
    const topic = await prisma.topic.findFirst({
      where: { id: topicId, notebook: { course: { semester: { userId } } } },
    });
    if (!topic) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }
  }

  let sourceType: DocumentSourceType;
  let title: string;
  let storagePath: string | null = null;
  let sourceUrl: string | null = null;
  let extractedText: string | null = null;
  let mimeType: string | null = null;
  let byteSize: number | null = null;

  if (file) {
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "File too large (25MB max)" }, { status: 413 });
    }
    sourceType = inferSourceType(file.name, file.type || "");
    title = providedTitle || file.name;
    mimeType = file.type || null;
    byteSize = file.size;

    const buffer = Buffer.from(await file.arrayBuffer());
    const document = await prisma.document.create({
      data: {
        userId,
        topicId,
        title,
        sourceType,
        mimeType,
        byteSize,
        status: "PENDING",
      },
    });

    storagePath = await saveUploadedFile(userId, document.id, file.name, buffer);
    await prisma.document.update({ where: { id: document.id }, data: { storagePath } });

    after(() => ingestDocument(document.id));
    return NextResponse.json({ id: document.id }, { status: 201 });
  }

  if (url) {
    sourceType = /youtube\.com|youtu\.be/.test(url) ? "YOUTUBE" : "URL";
    title = providedTitle || url;
    sourceUrl = url;
  } else if (pastedText) {
    sourceType = "TEXT";
    title = providedTitle || "Pasted text";
    extractedText = pastedText;
  } else {
    return NextResponse.json(
      { error: "Provide a file, url, or pasted text" },
      { status: 400 },
    );
  }

  const document = await prisma.document.create({
    data: {
      userId,
      topicId,
      title,
      sourceType,
      sourceUrl,
      extractedText,
      status: "PENDING",
    },
  });

  after(() => ingestDocument(document.id));
  return NextResponse.json({ id: document.id }, { status: 201 });
}
