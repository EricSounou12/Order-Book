import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Local-disk file storage for uploaded documents. Swap this for an
 * S3/R2-backed implementation in production — every caller only depends on
 * `saveUploadedFile` returning an opaque path/key that `ingest.ts` can read
 * back later.
 */
const STORAGE_ROOT = path.join(process.cwd(), ".storage", "uploads");

export async function saveUploadedFile(
  userId: string,
  documentId: string,
  fileName: string,
  buffer: Buffer,
): Promise<string> {
  const dir = path.join(STORAGE_ROOT, userId);
  await mkdir(dir, { recursive: true });

  const safeName = fileName.replace(/[^a-zA-Z0-9_.-]/g, "_");
  const filePath = path.join(dir, `${documentId}-${safeName}`);
  await writeFile(filePath, buffer);

  return filePath;
}

/** Removes a stored upload; missing files are ignored (already cleaned up). */
export async function deleteStoredFile(storagePath: string): Promise<void> {
  await rm(storagePath, { force: true });
}
