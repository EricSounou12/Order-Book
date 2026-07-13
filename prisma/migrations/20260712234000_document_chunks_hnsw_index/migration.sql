-- HNSW index for cosine-similarity nearest-neighbor search over chunk embeddings.
-- Not expressible in schema.prisma (Unsupported types), so added by hand.
CREATE INDEX IF NOT EXISTS "document_chunks_embedding_hnsw_idx"
  ON "document_chunks"
  USING hnsw (embedding vector_cosine_ops);
