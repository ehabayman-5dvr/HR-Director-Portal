# Feature Specification: Dual-Surface CV Upload & Async AI Ingestion Pipeline

**Feature Branch**: `002-upload-and-ai-pipeline`

**Created**: 2026-12-09

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, user Public Careers rules, and `Resources/Frontend-Code-References/1 · Careers — upload CV-html/Main.dc.html` + `5 · Upload & delete states-html/States.dc.html`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - External Candidate Submits a CV on the Public Careers Page (Priority: P1)

A job applicant visits the public Careers page (`/`), drags and drops (or browses for) a single CV file (PDF, DOC, or DOCX up to 5 MB), sees the upload complete, and receives a plain **"Done"** confirmation screen with an **"Upload another CV"** button—without any reference number or internal AI processing states exposed.

**Why this priority**: Primary external intake funnel matching Screen 1 (`Main.dc.html`) while protecting internal pipeline details and preventing spam.

**Independent Test**: Visit `/` unauthenticated, upload a valid 1 MB PDF, confirm `202 Accepted` returns immediately, UI shows plain "Done" confirmation (no reference code, no AI status) with "Upload another CV", and verify a `documents` row (`source = 'careers_page'`) is created and processed asynchronously in PostgreSQL.

**Acceptance Scenarios**:

1. **Given** an unauthenticated candidate visits `/`, **When** they open the file picker or drop files onto the dropzone, **Then** only a **single file** is accepted (`multiple` disabled; dropping multiple files rejects with a clear single-file message).
2. **Given** a candidate selects an invalid file type (e.g., `.png`, `.zip`) or a file larger than 5 MB (`5,242,880` bytes), **When** client-side or server-side validation runs, **Then** the upload is blocked with a clear, specific inline error message.
3. **Given** a candidate uploads a valid PDF/DOC/DOCX within the rate limit, **When** `POST /api/public/upload` finishes storing the file and inserting the DB record, **Then** the UI transitions to a plain **"Done"** confirmation state (no reference number, no AI processing steps) with an **"Upload another CV"** button, while AI extraction runs asynchronously in the background via `after()`.
4. **Given** a candidate exceeds `PUBLIC_UPLOAD_RATE_LIMIT_MAX` submissions within `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES`, **When** they attempt another upload on `/`, **Then** `POST /api/public/upload` returns `429 Too Many Requests` with a friendly retry-later message and does not store the file or invoke OpenAI.

---

### User Story 2 - Authenticated HR User Batch-Uploads CVs from the Dashboard (Priority: P1)

An authenticated HR user clicks **Upload CVs** in the Dashboard (`/dashboard`), opens the HR multi-file Upload modal/drawer, drops up to multiple CVs (PDF, DOC, DOCX, <= 5 MB each), sees distinct per-file **Upload Progress (%)** and **AI Processing Status** (`uploading` -> `processing` -> `completed` | `needs_review` | `failed`), and is exempt from the public IP rate limit.

**Why this priority**: Enables HR staff to bulk-ingest CVs from email/agencies without blocking the UI or hitting public rate limits.

**Independent Test**: Sign in as an allowlisted HR user, upload 3 files simultaneously (e.g., 1 PDF, 1 DOCX, 1 invalid >5 MB file), confirm the invalid file shows a per-file rejection reason while the 2 valid files upload in parallel, display distinct upload progress vs AI processing status, and finish with structured metadata + 1536-dim embeddings in PostgreSQL.

**Acceptance Scenarios**:

1. **Given** an authenticated HR user opens the Upload modal on `/dashboard` and selects 5 valid CVs, **When** upload begins, **Then** each file uploads without blocking the UI, is exempt from `public_upload_rate_limits`, shows upload progress (%) followed by `processing` status, and updates automatically when finished.
2. **Given** an HR user drops a mix of valid and invalid files (wrong MIME/extension or > 5 MB), **When** validated, **Then** invalid files display clear per-file rejection messages while valid files proceed normally.

---

### User Story 3 - Async AI Extraction, Deterministic Review Gate & Manual Retry (Priority: P1)

For every uploaded file (public or HR), a non-blocking background job via Next.js `after()` reads the original file (multimodal PDF for `.pdf`, `mammoth` text for `.docx`, `word-extractor` text for `.doc`), calls `extractCvMetadata()` and `embedText()` via `src/lib/ai.ts`, enforces the deterministic `needs_review` rule, and persists results via Drizzle. If any step fails, the row transitions to `failed` with `error_message` and HR can trigger `POST /api/documents/[id]/retry`.

**Why this priority**: Core intelligence layer that powers filtering and zero-LLM semantic search.

**Independent Test**: Upload a clear English/Arabic PDF, a DOCX, and a blurry/incomplete CV (or simulated API failure); verify `completed`, `needs_review`, and `failed` transitions respectively, and verify clicking **Retry** on a `failed` document re-runs extraction and transitions it to `completed` / `needs_review`.

**Acceptance Scenarios**:

1. **Given** a valid `.pdf` is uploaded, **When** the `after()` pipeline executes, **Then** `extractCvMetadata()` sends the original PDF buffer natively (`type: 'file'`) to `OPENAI_EXTRACTION_MODEL` (default `gpt-6-luna`) with `CvExtractionSchema`, normalizes empty/placeholder strings, generates a `1536`-dim composite embedding via `embedText()`, and saves all columns via Drizzle.
2. **Given** a valid `.docx` or `.doc` is uploaded, **When** the `after()` pipeline executes, **Then** text is extracted in pure Node.js (`mammoth` for `.docx`, `word-extractor` for `.doc`) without converting to PDF, passed to `OPENAI_EXTRACTION_MODEL` (default `gpt-6-luna`) with `CvExtractionSchema`, embedded via `embedText()`, and saved via Drizzle.
3. **Given** the LLM returns `confidence < 0.70`, missing `candidate_name`, missing `current_title` (for non-student/non-intern candidates), missing both `candidate_email` and `candidate_phone`, missing `location`, `experience_years === null`, `job_categories.length === 0`, or `needs_review === true`, **When** `extractCvMetadata()` returns, **Then** `review_reasons` records every triggered reason, `needs_review` is deterministically set to `true`, and `processing_status` is saved as `'needs_review'`.
4. **Given** an undergraduate/intern CV (`is_student_or_intern === true || seniority_level === 'Intern'`) has `current_title = null` and `experience_years = 0` with all other required fields present and `confidence >= 0.70`, **When** `extractCvMetadata()` evaluates the review gate, **Then** `missing_current_title` is NOT added and the CV completes normally (`processing_status = 'completed'`).
5. **Given** OpenAI or text extraction throws an error, **When** the `after()` catch block runs, **Then** `processing_status` is set to `'failed'` with a concise `error_message`, the file remains in storage, and `POST /api/documents/[id]/retry` re-triggers the pipeline while preserving any fields in `edited_fields`.

---

### Edge Cases

- What happens when `PUBLIC_UPLOAD_RATE_LIMIT_MAX=0` or `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES=0`? Rate limiting is completely bypassed for `POST /api/public/upload`.
- What happens if a file has a `.pdf` extension but forged MIME/magic bytes (e.g., an executable renamed to `.pdf`)? Server-side validation checks both extension/MIME and magic-byte signatures (`%PDF`, `PK\x03\x04` for DOCX, OLE2 `D0 CF 11 E0` for DOC) before uploading to storage.
- What happens if a `.doc` or `.docx` contains zero extractable text (e.g., image-only DOCX)? Transition to `needs_review` (or `failed` with a clear message if unreadable) rather than hallucinating candidate fields.
- What happens if `storage.uploadFile()` succeeds but the subsequent Drizzle `INSERT` fails? Clean up the uploaded storage object via `storage.deleteFile()` so no orphaned files remain.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST encapsulate all file storage operations in `src/lib/storage.ts` (`uploadFile`, `getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, `deleteFile`), storing only relative keys (`originals/{uuid}.{ext}`) in PostgreSQL. Original `.pdf`, `.doc`, and `.docx` files MUST be stored as-is with zero PDF conversion.
- **FR-002**: System MUST enforce allowed formats (`pdf`, `doc`, `docx`) and `5 MB` (`5,242,880` bytes) maximum file size on both client and server (including magic-byte verification on the server).
- **FR-003**: Public Careers page (`/`) MUST match `1 · Careers — upload CV-html/Main.dc.html` visual design (updating copy from "10 MB" to "5 MB"), restrict uploads to a single file per submission (no multi-select), and show a plain **"Done"** confirmation screen (no reference number, no internal AI processing steps) with an **"Upload another CV"** button.
- **FR-004**: `POST /api/public/upload` MUST enforce an env-configurable IP rate limit (`PUBLIC_UPLOAD_RATE_LIMIT_MAX`, default `1`; `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES`, default `60`; `0` disables) backed by `public.public_upload_rate_limits` storing HMAC-SHA256 IP hashes keyed with `RATE_LIMIT_SALT` queried via Drizzle—never storing raw IP addresses.
- **FR-005**: `POST /api/documents/upload` (protected by `requireHrUser()`) MUST support multi-file HR uploads, be exempt from public IP rate limiting, store `source = 'hr_dashboard'` and `uploaded_by_email = hrUser.email`, and return `202 Accepted` with created document IDs.
- **FR-006**: `src/lib/ai.ts` MUST implement `AIProvider` using the official `openai` SDK with configurable model env vars (`OPENAI_EXTRACTION_MODEL`, default `gpt-6-luna`, + `zodResponseFormat(CvExtractionSchema)`; `OPENAI_EMBEDDING_MODEL`, default `text-embedding-3-small`, with `dimensions: 1536`). `CvExtractionSchema` MUST include nullable `candidate_name`, `current_title`, `is_student_or_intern`, `candidate_email`, `candidate_phone`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `education`, `location`, `confidence`, `needs_review`, and `summary`.
- **FR-007**: `extractCvMetadata()` MUST support `.pdf` (multimodal `type: 'file'`), `.docx` (`mammoth`), and `.doc` (`word-extractor`), MUST normalize empty/placeholder strings (`"N/A"`, `"none"`, `"not specified"`, whitespace) to `null` / empty arrays, MUST incorporate mandatory identity/contact fields into the confidence grading rubric, and MUST compute structured `review_reasons` + deterministic `needs_review` (exempting explicit students/undergrads/interns from `missing_current_title`, while flagging graduated/non-intern CVs missing `current_title`).
- **FR-008**: Composite embedding input MUST concatenate normalized extracted fields (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `skills`, `languages`, `summary`) into a single string embedded once via `embedText()`.
- **FR-009**: Background ingestion MUST run via Next.js `after()` and expose `POST /api/documents/[id]/retry` (protected by `requireHrUser()`) to re-run extraction + embedding on `failed` documents while preserving any fields recorded in `edited_fields`.

### Key Entities

- **`documents`**: Stores `storage_key`, `file_name`, `file_type`, `file_size_bytes`, `source` (`'careers_page' | 'hr_dashboard'`), `uploaded_by_email` (`'public:careers'` or HR email), `processing_status`, `error_message`, extracted metadata columns, `raw_extraction`, and `summary_embedding`.
- **`public_upload_rate_limits`**: Stores `id`, `ip_hash`, `created_at` for sliding-window rate-limit checks and periodic pruning of expired entries.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Both public and HR upload endpoints return `202 Accepted` in under 2 seconds (excluding network transfer time) without waiting for OpenAI extraction to complete.
- **SC-002**: 100% of invalid file types, > 5 MB files, and rate-limited public requests are rejected server-side before storage upload or OpenAI invocation.
- **SC-003**: Public Careers UI never renders a reference code or internal `processing` / `needs_review` / `failed` state.
- **SC-004**: PDF, DOCX, and DOC test CVs (including Arabic/English mixed content) produce valid typed Drizzle records and non-null `1536`-dim `summary_embedding` vectors.

## Assumptions

- Vercel deployment uses Fluid Compute / Node.js runtime where Next.js `after()` supports background execution for 10–30 second OpenAI extraction calls.
- Client IP extraction reads standard proxy headers (`x-forwarded-for` first hop, `x-real-ip`) with a safe fallback for local development.
