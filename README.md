# Athena — AI Study Platform

Athena is an AI-native study platform: a private tutor, document-grounded
research assistant, and workspace organizer in one app. It teaches with
Socratic questioning instead of dumping answers, grounds every response in
material you upload, and works with either premium AI APIs or fully free
local models.

This repository contains the foundation layer of the platform — the part
everything else builds on:

- **Auth** — email/password accounts (Auth.js / NextAuth v5, credentials provider)
- **Smart workspace** — Semester → Course → Notebook → Topic hierarchy
- **Document ingestion + RAG** — upload PDFs, DOCX, PPTX, images (OCR,
  including a camera-capture option for photos of handwritten/printed text),
  code, text, markdown, CSV, or a URL; text is extracted, chunked, embedded,
  and stored in Postgres/pgvector for grounded retrieval with citations
- **Multi-provider AI layer** — OpenAI, Anthropic, Google Gemini, OpenRouter,
  Groq, DeepSeek, Together AI, and local Ollama models behind one interface,
  with per-task model routing (e.g. a cheap model for flashcards, Claude for
  reasoning) and encrypted API key storage
- **Socratic AI tutor** — streaming chat that teaches through guided
  questions, cites the student's own uploaded material, and adapts its tone
  per conversation mode (Socratic tutor / expert / ELI5 / professor)

Flashcards, spaced repetition, the planner, dashboard analytics, practice
mode, and the whiteboard are the next passes on top of this foundation — see
[Roadmap](#roadmap).

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn-style
components on Radix primitives · Prisma · PostgreSQL + pgvector · Auth.js v5 ·
Vercel AI SDK · Vitest

## Getting started

### Prerequisites

- Node.js 22+
- PostgreSQL 16+ with the [pgvector](https://github.com/pgvector/pgvector) extension available
- (Optional, for free mode) [Ollama](https://ollama.com) running locally

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | Session signing secret — `openssl rand -base64 32` |
| `API_KEY_ENCRYPTION_SECRET` | 32-byte base64 key used to encrypt stored provider API keys at rest — `openssl rand -base64 32` |
| `OLLAMA_BASE_URL` | Defaults to `http://127.0.0.1:11434`; only needed if Ollama runs elsewhere |
| `BLOB_READ_WRITE_TOKEN` | Optional. Enables [Vercel Blob](https://vercel.com/docs/storage/vercel-blob) for uploaded documents — required in production on Vercel, since its serverless filesystem is ephemeral. Omit locally to store uploads on disk. |

### 3. Set up the database

```bash
createdb athena
psql athena -c "CREATE EXTENSION IF NOT EXISTS vector;"
npx prisma migrate deploy
```

### 4. Run it

```bash
npm run dev
```

Visit `http://localhost:3000`, sign up, and either add a provider API key in
Settings or install [Ollama](https://ollama.com/download) + `ollama pull
llama3.1` for fully free local mode.

## Scripts

```bash
npm run dev      # start the dev server
npm run build    # production build
npm run lint     # ESLint
npm run test     # Vitest unit tests
```

## Architecture

See [docs/architecture.md](docs/architecture.md) for how the AI provider
abstraction, RAG pipeline, and data model fit together.

## Security

- Provider API keys are encrypted at rest (AES-256-GCM) and only decrypted
  in-memory for the duration of a single call — see `src/lib/crypto/secrets.ts`.
- Password hashing via bcrypt; sessions via signed JWTs (Auth.js).
- URL-based document ingestion validates scheme and resolves/blocks
  loopback, private (RFC1918), and link-local addresses — including on every
  redirect hop — to prevent SSRF against internal infrastructure or cloud
  metadata endpoints. See `src/lib/rag/url-safety.ts`.
- A restrictive `Content-Security-Policy` (`next.config.ts`) limits
  `img-src`/`connect-src` to same-origin, closing the standard
  markdown-image data-exfiltration channel some LLM chat UIs are vulnerable
  to if a reply were ever prompt-injected into emitting an attacker-hosted
  image URL.
- Every workspace/document/conversation query is scoped to the
  authenticated user's ownership at the database level, not just hidden in
  the UI.
- Uploaded files are stored on Vercel Blob in production (local disk isn't
  persistent on serverless) under unguessable, randomized URLs — see
  `src/lib/rag/storage.ts`. Note this is access-through-obscurity, not a
  real ACL: anyone with the exact URL can read the file. Fine for study
  material; revisit if this ever needs to hold anything sensitive.

## Roadmap

Built on top of this foundation, in rough priority order:

- Flashcards (AI-generated + manual) with SM-2 / Leitner spaced repetition
- AI planner (daily/weekly/exam-countdown schedules, Pomodoro)
- Practice mode (MCQ, short answer, coding, math, adaptive difficulty)
- Dashboard (mastery %, study streak, knowledge graph, exam readiness)
- Concept maps, cheat sheets, vocabulary lists, essay/code feedback
- AI whiteboard, coding sandbox, research/citation mode
- Voice, mobile app, browser extension, collaborative study rooms
