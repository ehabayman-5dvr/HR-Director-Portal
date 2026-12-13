# Implementation Plan: Dual-Surface CV Upload & Async AI Ingestion Pipeline

**Branch**: `002-upload-and-ai-pipeline` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/002-upload-and-ai-pipeline/spec.md`

## Summary

Build both CV upload entry points—the public Careers single-file page (`/` -> `POST /api/public/upload` with plain "Done" confirmation, no reference number, no internal AI states, and HMAC-SHA256 hashed-IP PostgreSQL rate limiting) and the authenticated HR multi-file batch upload flow (`POST /api/documents/upload`, exempt from rate limits)—backed by isolated private storage (`src/lib/storage.ts`), pure Node.js format handling (multimodal PDF + `mammoth` DOCX + `word-extractor` DOC), provider-agnostic OpenAI extraction & embedding (`src/lib/ai.ts`, configurable `OPENAI_EXTRACTION_MODEL` defaulting to `gpt-6-luna`), deterministic `review_reasons` + `needs_review` (exempting explicit students/interns from `missing_current_title`), Next.js `after()` background processing, and `POST /api/documents/[id]/retry` preserving `edited_fields`.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS
**Primary Dependencies**: `openai` (official SDK), `zod`, `mammoth` (DOCX text extraction), `word-extractor` (DOC text extraction), `drizzle-orm`, `@supabase/supabase-js` (Storage only inside `src/lib/storage.ts`), `next/server` (`after`)
**Storage**: Private Supabase Storage bucket (`originals/{uuid}.{ext}`) + PostgreSQL `documents` and `public_upload_rate_limits`
**Testing**: Vitest unit tests for file magic-byte validation, placeholder normalization, deterministic `review_reasons`/`needs_review` gate (including intern/undergrad vs graduated `current_title` cases), `edited_fields` merge logic, composite embedding builder, and HMAC-SHA256 rate-limit logic
**Target Platform**: Vercel Serverless (Node.js runtime with `after()`)
**Performance Goals**: Upload endpoints return `202 Accepted` in `< 2s`; async AI pipeline completes in background without blocking UI
**Constraints**: Strict 5 MB (`5,242,880` bytes) + magic-byte validation; zero PDF conversion; zero raw IP persistence; zero internal AI states on Public Careers UI

## Constitution Check

- [x] **I. PostgreSQL & Drizzle Portability:** Rate-limit checks and document inserts/updates use Drizzle ORM exclusively.
- [x] **II. Storage Isolation:** `src/lib/storage.ts` encapsulates `uploadFile`, `getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, and `deleteFile` using relative keys only.
- [x] **III. Dual-Surface Access & Rate Limiting:** Public `/` enforces single-file only, plain "Done" confirmation, and HMAC-SHA256 (`RATE_LIMIT_SALT`) rate limit (`0` disables); HR `/api/documents/upload` requires `requireHrUser()` and bypasses rate limiting.
- [x] **IV & V. Modular AI, Normalization & Review Gate:** `src/lib/ai.ts` uses `OPENAI_EXTRACTION_MODEL ?? 'gpt-6-luna'` + `OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small'`, normalizes placeholders, computes `review_reasons`, exempts explicit students/interns from `missing_current_title`, and preserves `edited_fields` on retry.
- [x] **VII. Non-Blocking Async Execution:** Uses Next.js `after()` + explicit `failed` state + `POST /api/documents/[id]/retry`.

## Project Structure

### Source Code (additions for this feature)

```text
src/
├── app/
│   ├── page.tsx                              # Screen 1 Public Careers single-file upload page (Server Component shell)
│   └── api/
│       ├── public/
│       │   └── upload/
│       │       └── route.ts                  # Public single-file upload + HMAC rate limit + after() ingestion
│       └── documents/
│           ├── upload/
│           │   └── route.ts                  # Authenticated HR multi-file batch upload (rate-limit exempt)
│           └── [id]/
│               └── retry/
│                   └── route.ts              # Authenticated manual Retry preserving edited_fields
├── components/
│   ├── careers/
│   │   └── careers-upload-card.tsx           # Client single-file dropzone + plain "Done" confirmation (no ref code / no AI states)
│   └── upload/
│       └── hr-upload-modal.tsx               # Client HR multi-file batch dropzone modal (Upload % vs AI status)
└── lib/
    ├── storage.ts                            # Isolated Supabase private Storage wrapper (relative keys only)
    ├── file-validation.ts                    # Extension, MIME, 5 MB limit, and magic-byte verification
    ├── rate-limit.ts                         # HMAC-SHA256 IP hashing + Drizzle sliding-window check
    ├── cv-text-extractor.ts                  # Pure Node.js DOCX (mammoth) & DOC (word-extractor) text extraction
    ├── ai.ts                                 # AIProvider interface, OpenAI adapter, normalization, review_reasons, embedText
    └── ingestion.ts                          # processDocument(documentId) orchestration + edited_fields merge
```

## Complexity Tracking

No constitutional violations. Pure Node.js DOCX/DOC parsing avoids external conversion microservices while keeping Vercel deployment self-contained.
