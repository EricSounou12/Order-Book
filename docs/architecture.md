# Architecture

## Layout

```
src/
  app/                 Routes (App Router)
    (auth)/            /login, /signup — unauthenticated
    app/                /app/* — authenticated shell (sidebar + topbar)
    api/                Route handlers: auth, chat streaming, document upload, Ollama status
  components/
    ui/                 Design-system primitives (button, card, dialog, ...)
    layout/             App shell: sidebar, mobile drawer, user menu, theme toggle
    chat/               Tutor chat UI
    workspace/          Workspace tree + document upload/list
    settings/           API key vault, model routing, local-mode status
  lib/
    ai/                 Provider registry, model resolution, encrypted API key vault
    auth/                Auth.js config, server actions
    rag/                 Extraction, chunking, embedding storage/retrieval, ingestion pipeline
    tutor/               System prompt, conversation persistence, learning memory
    workspace/           Semester/Course/Notebook/Topic CRUD
    db/                  Prisma client singleton
    crypto/              AES-256-GCM secret encryption
prisma/
  schema.prisma          Data model
  migrations/             SQL migrations (includes a hand-written HNSW index migration)
```

## AI provider abstraction

Every model call — chat or embedding — goes through
`src/lib/ai/get-model.ts`. It never talks to a provider directly; instead it
resolves a provider + model id and builds an AI SDK `LanguageModel` /
`EmbeddingModel` via `src/lib/ai/registry.ts`, a static catalogue of every
supported provider's chat models, embedding model, and capabilities.

Resolution order for a task (`resolveModelForTask`, `resolveEmbeddingModel`):

1. **Explicit user preference** — `ModelTaskPreference` row for that task (set in Settings → Model routing)
2. **Any premium provider the user has a key for** — picks that provider's model whose declared `strengths` include the task
3. **Local Ollama** — the zero-config fallback that makes free mode work

OpenRouter, Groq, DeepSeek, and Together are all OpenAI-compatible APIs, so
they're wired through `@ai-sdk/openai-compatible` with just a different
`baseURL`. Ollama is wired the same way, since it also exposes an
OpenAI-compatible endpoint at `/v1`.

API keys are stored via `src/lib/ai/api-keys.ts`, encrypted at rest with
AES-256-GCM (`src/lib/crypto/secrets.ts`). Only ciphertext, IV, and auth tag
are persisted — the raw key is decrypted in memory only for the duration of
a single provider call and is never logged.

### Embedding dimension normalization

Different providers' embedding models output different vector sizes (OpenAI
`text-embedding-3-small` = 1536, Google `text-embedding-004` = 768, Ollama
`nomic-embed-text` = 768, Together `bge-large` = 1024). Rather than a
per-provider schema, `document_chunks.embedding` is a single fixed
`vector(1536)` column, and `normalizeEmbeddingDimension` in
`src/lib/rag/store.ts` zero-pads or truncates every embedding to fit it.
This is safe because embeddings from different models are never meaningfully
comparable anyway — retrieval only ever works within one user's corpus, and
`resolveEmbeddingModel` guarantees a user always embeds with the same
provider/model until they explicitly change it in Settings.

## RAG pipeline

1. **Upload** (`POST /api/documents`) — accepts a file, a URL, or pasted
   text; infers the source type from the file extension; creates a
   `Document` row with `status: PENDING`; kicks off ingestion via Next's
   `after()` so the upload request returns immediately.
2. **Extract** (`src/lib/rag/extract.ts`) — dispatches by source type:
   `pdf-parse` for PDF, `mammoth` for DOCX, a small JSZip-based slide-XML
   reader for PPTX, `tesseract.js` for image OCR, or a plain-text pass for
   TXT/MD/CSV/code. `status → EXTRACTING`.
3. **Chunk** (`src/lib/rag/chunk.ts`) — splits on paragraph boundaries, then
   sentence boundaries, then (for punctuation-free text like minified code
   or CSV rows) a fixed word-window, packing everything into ~400-token
   chunks with a sliding overlap so context isn't lost at chunk edges.
   `status → CHUNKING`.
4. **Embed & store** (`src/lib/rag/ingest.ts`, `store.ts`) — batches chunks
   through `resolveEmbeddingModel`'s embedding model, then inserts each
   chunk via raw SQL (`INSERT ... VALUES (..., $1::vector, ...)`) since
   Prisma Client has no native vector type — the column is declared
   `Unsupported("vector(1536)")` in `schema.prisma` and managed through
   `$executeRaw`/`$queryRaw`. `status → EMBEDDING → READY` (or `FAILED` with
   a message the UI surfaces directly, with a retry button).
5. **Retrieve** (`src/lib/rag/retrieve.ts`) — embeds the student's message
   with the same per-user embedding model, then does a cosine-distance
   nearest-neighbor search (`embedding <=> query_vector`, HNSW-indexed)
   scoped to the conversation's topic, returning chunks with a similarity
   score and formatting them into a numbered citation block the tutor's
   system prompt quotes from directly.

## Tutor chat

`POST /api/chat` (`src/app/api/chat/route.ts`):

1. Loads the `Conversation` (provider/model/mode were snapshotted when the
   conversation was created).
2. Persists the student's new message immediately, so it survives even if
   generation fails downstream.
3. Retrieves RAG context for the message, pulls the student's learning
   memory and weak topics (`src/lib/tutor/memory.ts`), and builds a system
   prompt (`src/lib/tutor/system-prompt.ts`) that encodes the Socratic
   teaching style, citation instructions, and personalization.
4. Streams the response via `streamText(...).toUIMessageStreamResponse()`
   and persists the assistant's final message (plus citations) in
   `onFinish`.

Setup failures (bad API key, provider unreachable, etc.) are caught before
streaming starts and turned into a plain-text error response with a
provider-aware message ("OpenAI rejected the request — check your API key in
Settings"); the client (`src/components/chat/chat-view.tsx`) surfaces this as
an inline error with a retry action instead of failing silently.

## Data model

See `prisma/schema.prisma`. Highlights:

- `User` → `ApiKey[]`, `ModelTaskPreference[]`, `Semester[]`, `Document[]`,
  `Conversation[]`, `UserMemory`, `TopicMastery[]`
- `Semester → Course → Notebook → Topic` — the workspace hierarchy;
  `Document` and `Conversation` both optionally hang off a `Topic`
- `Document → DocumentChunk[]` — one row per chunk, each with its own
  embedding
- `Conversation → Message[]` — chat history; `Message.citations` is a JSON
  snapshot of the chunks that grounded that specific reply
- `UserMemory` / `TopicMastery` — the persistent learning signal the system
  prompt draws on (learning style, study streak, per-topic mastery score)
