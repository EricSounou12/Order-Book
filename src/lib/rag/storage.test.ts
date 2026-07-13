import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const originalToken = process.env.BLOB_READ_WRITE_TOKEN;

afterEach(() => {
  if (originalToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
  else process.env.BLOB_READ_WRITE_TOKEN = originalToken;
  vi.resetModules();
  vi.doUnmock("@vercel/blob");
});

describe("storage (local disk, no BLOB_READ_WRITE_TOKEN)", () => {
  beforeEach(() => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    vi.resetModules();
  });

  it("round-trips a saved file through read and delete", async () => {
    const { saveUploadedFile, readStoredFile, deleteStoredFile } = await import(
      "@/lib/rag/storage"
    );

    const userId = randomUUID();
    const documentId = randomUUID();
    const buffer = Buffer.from("hello from a test upload");

    const storagePath = await saveUploadedFile(userId, documentId, "notes.txt", buffer);
    expect(storagePath).not.toMatch(/^https?:\/\//);

    const readBack = await readStoredFile(storagePath);
    expect(readBack.toString("utf8")).toBe("hello from a test upload");

    await deleteStoredFile(storagePath);
    await expect(readStoredFile(storagePath)).rejects.toThrow();
  });

  it("does not throw when deleting an already-missing local file", async () => {
    const { deleteStoredFile } = await import("@/lib/rag/storage");
    await expect(deleteStoredFile("/tmp/does-not-exist-athena-test")).resolves.not.toThrow();
  });
});

describe("storage (Vercel Blob, BLOB_READ_WRITE_TOKEN set)", () => {
  beforeEach(() => {
    process.env.BLOB_READ_WRITE_TOKEN = "test-token";
    vi.resetModules();
  });

  it("uploads through @vercel/blob and returns its URL", async () => {
    const put = vi.fn().mockResolvedValue({ url: "https://blob.example.com/uploads/abc" });
    vi.doMock("@vercel/blob", () => ({ put, del: vi.fn() }));

    const { saveUploadedFile } = await import("@/lib/rag/storage");
    const result = await saveUploadedFile("user-1", "doc-1", "scan.png", Buffer.from("x"));

    expect(result).toBe("https://blob.example.com/uploads/abc");
    expect(put).toHaveBeenCalledWith(
      "uploads/user-1/doc-1-scan.png",
      expect.any(Buffer),
      expect.objectContaining({ access: "public" }),
    );
  });

  it("deletes a blob URL through @vercel/blob's del", async () => {
    const del = vi.fn().mockResolvedValue(undefined);
    vi.doMock("@vercel/blob", () => ({ put: vi.fn(), del }));

    const { deleteStoredFile } = await import("@/lib/rag/storage");
    await deleteStoredFile("https://blob.example.com/uploads/abc");

    expect(del).toHaveBeenCalledWith("https://blob.example.com/uploads/abc");
  });
});
