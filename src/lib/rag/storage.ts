import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * File storage for uploaded documents, returning an opaque path/URL that
 * `ingest.ts` can read back later. Vercel's serverless filesystem is
 * ephemeral, so when `BLOB_READ_WRITE_TOKEN` is set (present automatically
 * once Vercel Blob is enabled on the project) uploads go there instead of
 * local disk, which remains the default for local development.
 */
const STORAGE_ROOT = path.join(process.cwd(), ".storage", "uploads");

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export async function saveUploadedFile(
  userId: string,
  documentId: string,
  fileName: string,
  buffer: Buffer,
): Promise<string> {
  const safeName = fileName.replace(/[^a-zA-Z0-9_.-]/g, "_");

  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`uploads/${userId}/${documentId}-${safeName}`, buffer, {
      access: "public",
    });
    return blob.url;
  }

  const dir = path.join(STORAGE_ROOT, userId);
  await mkdir(dir, { recursive: true });

  const filePath = path.join(dir, `${documentId}-${safeName}`);
  await writeFile(filePath, buffer);

  return filePath;
}

/** Reads back a stored upload, whether it's a Blob URL or a local path. */
export async function readStoredFile(storagePath: string): Promise<Buffer> {
  if (storagePath.startsWith("http://") || storagePath.startsWith("https://")) {
    const res = await fetch(storagePath);
    if (!res.ok) {
      throw new Error(`Failed to read stored file (${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  const { readFile } = await import("node:fs/promises");
  return readFile(storagePath);
}

/** Removes a stored upload; missing files are ignored (already cleaned up). */
export async function deleteStoredFile(storagePath: string): Promise<void> {
  if (storagePath.startsWith("http://") || storagePath.startsWith("https://")) {
    const { del } = await import("@vercel/blob");
    await del(storagePath).catch(() => {});
    return;
  }

  await rm(storagePath, { force: true });
}
