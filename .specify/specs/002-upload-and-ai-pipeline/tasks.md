---
description: "Atomic task list for 002-upload-and-ai-pipeline"
---

# Tasks: Dual-Surface CV Upload & Async AI Ingestion Pipeline

**Input**: Design documents from `.specify/specs/002-upload-and-ai-pipeline/`
**Prerequisites**: `001-auth-and-shell` complete, `plan.md`, `spec.md`

## Phase 1: Setup & Dependencies

- [x] T001 Install AI and document-parsing dependencies (`openai`, `mammoth`, `word-extractor`) and verify TypeScript types (add ambient declaration for `word-extractor` in `src/types/` if needed)

---

## Phase 2: Foundational Core Libraries (Storage, Validation, Rate Limit, AI)

- [x] T002 [P] Implement `src/lib/file-validation.ts` enforcing `pdf`/`doc`/`docx`, `<= 5,242,880` bytes, MIME check, and magic-byte verification (`%PDF`, ZIP `PK\x03\x04` for DOCX, OLE2 `D0 CF 11 E0` for DOC)
- [x] T003 [P] Implement `src/lib/storage.ts` encapsulating `uploadFile`, `getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, and `deleteFile` against the private Supabase Storage bucket using relative keys (`originals/{uuid}.{ext}`)
- [x] T004 [P] Implement `src/lib/rate-limit.ts` hashing client IPs with HMAC-SHA256 (`RATE_LIMIT_SALT`), enforcing `PUBLIC_UPLOAD_RATE_LIMIT_MAX` / `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES` (`0` disables) via Drizzle on `public_upload_rate_limits`, and pruning expired rows
- [x] T005 [P] Implement `src/lib/cv-text-extractor.ts` extracting clean text for `.docx` (`mammoth.extractRawText`) and `.doc` (`word-extractor`) in pure Node.js
- [x] T006 Implement `src/lib/ai.ts` with `CvExtractionSchema` (including `is_student_or_intern`), `AIProvider` interface, OpenAI adapter (`OPENAI_EXTRACTION_MODEL ?? 'gpt-6-luna'` multimodal PDF + text DOCX/DOC; `OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small'` 1536-dim), placeholder normalization (`"N/A"`, `"none"`, `"not specified"`, whitespace -> `null`/stripped), confidence rubric, deterministic `review_reasons` + `needs_review` override (exempting explicit students/interns from `missing_current_title`), and `buildCompositeEmbeddingText()`
- [x] T007 Implement `src/lib/ingestion.ts` (`processDocument(documentId)`) downloading the stored buffer, calling `extractCvMetadata()` + `embedText()`, merging results while preserving any column listed in `edited_fields`, re-evaluating `review_reasons`, persisting via Drizzle, and catching errors into `processing_status = 'failed'` + `error_message`
- [x] T008 [P] Write unit tests in `tests/unit/ai-and-validation.test.ts` covering magic-byte validation, placeholder normalization, deterministic `review_reasons` (including intern/undergrad vs graduated `current_title` rule and `experience_years = 0`), `edited_fields` preservation on merge, and rate-limit disable (`0`) + HMAC hashing

**Checkpoint**: All isolated libraries (`storage.ts`, `ai.ts`, `rate-limit.ts`, `ingestion.ts`) are unit-tested and ready for route handlers.

---

## Phase 3: User Story 1 — Public Careers Single-File Upload (Priority: P1)

**Goal**: External candidates upload a single CV on `/` and see a plain "Done" screen (no reference number, no internal AI states) protected by hashed-IP rate limiting.

**Independent Test**: Submit a valid PDF to `POST /api/public/upload`, verify `202 Accepted`, verify `429` after exceeding `PUBLIC_UPLOAD_RATE_LIMIT_MAX`, and verify `/` UI shows plain "Done" + "Upload another CV" with zero reference code or AI status.

- [x] T009 [US1] Implement `src/app/api/public/upload/route.ts` enforcing rate limit, single-file validation + magic bytes, private storage upload, Drizzle insert (`source = 'careers_page'`, `uploadedByEmail = 'public:careers'`, rollback storage on DB error), and scheduling `after(() => processDocument(doc.id))`
- [x] T010 [US1] Build `src/components/careers/careers-upload-card.tsx` (single-file dropzone, `multiple={false}`, client-side 5 MB + extension validation, upload progress bar, plain **"Done"** confirmation with no reference number and **"Upload another CV"** button, friendly `429` error state)
- [x] T011 [US1] Build `src/app/page.tsx` matching `1 · Careers — upload CV-html/Main.dc.html` (5DVR logo + Careers header, Dark/Light toggle, `HR login` link to `/login`, hero copy updated to "5 MB", `<CareersUploadCard />`, and footer)

---

## Phase 4: User Story 2 & User Story 3 — HR Multi-File Batch Upload & Manual Retry (Priority: P1)

**Goal**: Authenticated HR users batch-upload multiple CVs (exempt from public rate limits), track per-file upload % vs AI status, and retry failed jobs.

**Independent Test**: Authenticated HR user uploads 3 files (1 PDF, 1 DOCX, 1 oversized file), sees per-file validation + upload progress + AI status, and retries a failed document via `POST /api/documents/[id]/retry`.

- [x] T012 [US2] Implement `src/app/api/documents/upload/route.ts` guarded by `requireHrUser()` (exempt from public rate limit), accepting single or multiple files, validating each independently, uploading via `storage.uploadFile()`, inserting Drizzle rows (`source = 'hr_dashboard'`, `uploadedByEmail = hrUser.email`), and scheduling `after()` processing per file
- [x] T013 [US3] Implement `src/app/api/documents/[id]/retry/route.ts` guarded by `requireHrUser()`, resetting `processing_status = 'processing'` and `error_message = null`, and scheduling `after(() => processDocument(id))` (preserving `edited_fields`)
- [x] T014 [US2] Build `src/components/upload/hr-upload-modal.tsx` (Radix Dialog with focus trap, multi-file dropzone, client-side per-file validation, distinct Upload Progress % vs AI Processing Status badges, and callback to refresh Dashboard list)

---

## Phase 5: Verification Gate

- [x] T015 Run `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build` — verify all tests pass and confirm `openai` SDK is imported ONLY inside `src/lib/ai.ts`
