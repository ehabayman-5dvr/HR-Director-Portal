# HR Director (5D Talent) Constitution

## Core Principles

### I. PostgreSQL & Drizzle ORM Portability (NON-NEGOTIABLE)
All application state—documents, candidate metadata, `allowed_users` whitelist, `public_upload_rate_limits`, and `pgvector` embeddings—MUST live in PostgreSQL (`public` schema) and be accessed exclusively through **Drizzle ORM** (`drizzle-orm` + `postgres` driver) and **Drizzle Kit** (`drizzle-kit`) over standard `DATABASE_URL` and `DIRECT_URL` connection strings.
- `@supabase/supabase-js` MUST NEVER be used for database queries (`supabase.from()`, `supabase.rpc()`), and no Supabase-specific SQL RPC functions or triggers may be created.
- Foreign keys MUST NEVER reference Supabase's internal `auth.users` schema (e.g., `documents.uploaded_by_email` is stored as plain `text`).
- A future `pg_dump` migration to DigitalOcean Managed PostgreSQL MUST require zero application query rewrites.

### II. Storage Isolation & Original-Format Retention (NON-NEGOTIABLE)
All binary file storage operations MUST be encapsulated inside a single isolated module (`src/lib/storage.ts`) exposing `uploadFile`, `getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, and `deleteFile`.
- PostgreSQL MUST store only relative object keys (e.g., `originals/{uuid}.{ext}`)—never full `supabase.co` URLs.
- Original `.pdf`, `.doc`, and `.docx` files are stored untouched in private buckets. Server-side DOC/DOCX-to-PDF conversion is explicitly out of scope; each format is previewed natively in-app (PDF inline via signed URL, DOCX rendered as formatted HTML, DOC rendered as extracted text with download action).
- Candidate CVs contain sensitive PII: buckets MUST remain private and files MUST be served exclusively via short-lived signed URLs behind verified HR authentication.

### III. Dual-Surface Access Control & Rate-Limited Public Intake (NON-NEGOTIABLE)
- **HR Workspace (Invite-Only):** All HR routes (`/dashboard`, `/cv/[id]`, `/api/documents/*`) MUST enforce server-side Supabase Google OAuth session verification AND a Drizzle lookup against `public.allowed_users`. Non-allowlisted Google accounts MUST be immediately signed out and shown an inline "Access Restricted — Invite Only" state. All allowlisted HR users share a single workspace.
- **Public Careers Intake:** The public Careers page (`/`) accepts single-file CV submissions only (no multi-select, `pdf`/`doc`/`docx`, <= 5 MB enforced client & server), shows a plain "Done" confirmation with no reference number and an "Upload another CV" button, and exposes zero internal AI processing states to candidates.
- **Public Abuse Protection:** `POST /api/public/upload` MUST enforce an environment-configurable IP rate limit (`PUBLIC_UPLOAD_RATE_LIMIT_MAX`, `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES`; setting either to `0` disables the limit) backed by a hashed-IP PostgreSQL table (`public_upload_rate_limits`) queried via Drizzle. Client IPs MUST be hashed using HMAC-SHA256 with a secret server salt (`RATE_LIMIT_SALT`)—raw IP addresses MUST NOT be persisted. Authenticated HR batch uploads (`POST /api/documents/upload`) are exempt from this rate limit.

### IV. Modular Provider-Agnostic AI Layer (NON-NEGOTIABLE)
All LLM extraction and embedding calls MUST be encapsulated inside `src/lib/ai.ts` behind an extensible `AIProvider` interface exposing `extractCvMetadata()` and `embedText()`.
- V1 uses the official `openai` SDK: a configurable extraction model env var (`OPENAI_EXTRACTION_MODEL`, defaulting to `gpt-6-luna`) with Zod Structured Outputs (`CvExtractionSchema`) for extraction and `OPENAI_EMBEDDING_MODEL` (defaulting to `text-embedding-3-small`, `1536` dimensions) for multilingual embeddings.
- `.pdf` files are passed natively as multimodal PDF inputs (`type: 'file'`, base64 data URI) so scanned/multi-column/Arabic+English CVs are read without brittle PDF text scrapers.
- `.docx` files are extracted in pure Node.js (`mammoth`) and `.doc` files in pure Node.js (`word-extractor`), then passed to the configured extraction model using the identical `CvExtractionSchema`.
- Application routes and workers MUST NEVER import or invoke the `openai` SDK directly.

### V. No Hallucinated Candidate Data, Normalization & Deterministic Review Gate
AI extraction is assistive, never authoritative.
- If `candidate_name`, `current_title`, `candidate_email`, `candidate_phone`, `seniority_level`, `experience_years`, `education`, `location`, `job_categories`, or `skills` cannot be confidently determined from a CV, the field MUST be stored as `null` (or `[]` for arrays)—never invented. Empty/placeholder strings (`"N/A"`, `"none"`, `"not specified"`, whitespace) MUST be normalized to `null` (or stripped from arrays) before persistence.
- `extractCvMetadata()` MUST score confidence against both career data and mandatory candidate identity/contact fields (`candidate_name`, `current_title` for graduated/non-intern candidates, at least one of `candidate_email` or `candidate_phone`, and `location`), penalizing confidence whenever any required field is missing.
- `extractCvMetadata()` MUST compute structured `review_reasons` and enforce a deterministic TypeScript override regardless of the model's boolean output:
  - Explicit students/undergrads/interns (`is_student_or_intern === true || seniority_level === 'Intern'`) are exempt from the `missing_current_title` trigger (and `experience_years === 0` is valid); graduated/non-intern candidates missing `current_title` MUST be flagged with `missing_current_title`.
  - `needs_review = review_reasons.length > 0`, triggered by `model_flagged`, `low_confidence` (`< 0.70`), `missing_name`, `missing_current_title` (non-interns), `missing_contact` (neither email nor phone), `missing_location`, `missing_experience` (`experience_years === null`), or `missing_category` (`job_categories.length === 0`).
- Flagged (`needs_review`) CVs MUST still appear in the Dashboard and remain fully searchable and filterable by extracted fields.
- When `candidate_name` is `null`, UI views fall back cleanly to `file_name`.

### VI. Human-in-the-Loop Control, Edit Preservation & Zero-LLM Hybrid Search
- HR users MUST be able to manually edit, add, or remove extracted metadata/tags (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `candidate_email`, `candidate_phone`, `location`, `summary`, `needs_review`). Edits persist immediately via Drizzle, record modified field names in `edited_fields` so re-processing/re-embedding never silently overwrites manual HR corrections, and enqueue a background re-embedding via `after()`.
- **Mode A (Filter Browsing):** Pure Drizzle SQL `WHERE` filtering (`and(...)`, GIN array operators, B-tree range/enum filters) sorted by newest upload—zero external AI calls.
- **Mode B (Semantic Search):** Embed the search query once via `embedText(query)` and rank filtered rows via native Drizzle `cosineDistance(documents.summaryEmbedding, queryVector)`—**no LLM call is made at search time**.

### VII. Non-Blocking Async Processing & Explicit Failure Recovery
- Every uploaded CV transitions through a strict state machine: `uploading` -> `processing` -> `completed` | `needs_review` | `failed`.
- Background ingestion and manual-edit re-embedding execute asynchronously via Next.js native `after()` so uploads and edits return immediately without blocking the UI.
- Any parsing, storage, or AI error MUST transition the row to `failed`, persist `error_message`, and expose a manual Retry endpoint (`POST /api/documents/[id]/retry`). Files MUST NEVER be silently dropped.
- The HR Dashboard polls lightweight status updates while any visible document is in `processing` state.

## Design System & Web Engineering Standards

### Visual Identity (5D Talent Reference Screens)
All UI MUST faithfully implement the 5D Talent dark/light dual-theme design system from `Resources/Frontend-Code-References`:
- **Theme Support:** Dark mode default with user-toggleable Light mode persisted client-side.
  - Dark tokens: canvas `#09090B`, surfaces `#121215` / `#17171B` / `#1F1F24`, borders `#26262C` / `#34343C`, text `#F4F4F6` / `#B0B0BB` / `#8C8C97`, brand accent `#FF4D89`, primary CTA `#D9124F`.
  - Light tokens: canvas `#F5F5F7`, surfaces `#FFFFFF` / `#F7F7F9` / `#EFEFF3`, borders `#E4E4EA` / `#D2D2DA`, text `#161616` / `#50505C` / `#6B6B77`, brand accent `#D4124F`, primary CTA `#D9124F`.
- **Typography:** `Space Grotesk` (display/headings), `Inter` (UI body), `JetBrains Mono` (file badges, metadata pills, status labels) loaded via `next/font/google`.
- **Brand Assets:** Copy and serve the 5DVR light/dark logos from the reference assets into `public/brand/`.

### Frontend & Security Standards (Modern Web Guidance Baseline)
- **Next.js App Router + Strict TypeScript:** Server Components by default for initial data fetching and layout shells; isolate `"use client"` to interactive islands (dropzones, filter chips, list/card toggle, tag editor drawer, CV viewer, delete modal).
- **Accessible Primitives & Modern Web Baseline:** Tailwind CSS + Radix UI / shadcn/ui (or native `<dialog>` / Popover where appropriate) with zero inline style clutter, semantic HTML forms/controls, full keyboard navigation, focus traps on modals/drawers, WCAG AA contrast, Baseline CSS progressive enhancement, and responsive desktop/tablet layouts.
- **Core Web Vitals Targets:** Maintain `LCP < 2.5s`, `INP < 200ms`, and `CLS < 0.1` across all public and HR routes (using `next/font`, explicit asset dimensions, and zero-CLS skeletons).
- **UX Resilience & Skeleton Loading Standard:**
  - Optimistic UI updates for tag edits and deletions, plus explicit empty/error/retry states.
  - **Zero-CLS Skeleton Contracts:** Provide route-level App Router `loading.tsx` skeletons (`dashboard/loading.tsx`, `cv/[id]/loading.tsx`) and component-level skeletons matching exact List/Card/Preview geometry.
  - **Anti-Flash Threshold:** For in-page Dashboard filter/search refetches, subtly dim previous rows if response arrives in `< 150ms`; swap to view-matched List or Card skeletons if slower so instant SQL filters never flash.
  - **Theme & Accessibility:** Skeletons MUST use theme-aware surface tokens (`--s3`: `#1F1F24` dark / `#EFEFF3` light) with subtle shimmer, expose `aria-busy="true"` + `sr-only` status text, and disable shimmer animation under `prefers-reduced-motion`.
- **Input Validation:** Enforce allowed MIME types + extensions (`pdf`, `doc`, `docx`) and 5 MB max file size (`5,242,880` bytes) on both client and server.

## Development Workflow & Quality Gates

1. **Spec-Driven Lifecycle:** Every feature slice MUST have an approved `spec.md`, `plan.md`, and `tasks.md` under `.specify/specs/<###-feature-name>/` before implementation code is written.
2. **Modern Web Guidance First (AI Agents):** Before implementing HTML, CSS, or client-side UI components, coding agents MUST consult Google's Modern Web Guidance (`modern-web-guidance` / `mwg-web-baseline` skills when available) to avoid obsolete DOM/CSS patterns.
3. **Schema & Migration Discipline:** Every Drizzle schema change MUST be accompanied by a generated SQL migration (`drizzle-kit generate`) including `CREATE EXTENSION IF NOT EXISTS vector;` in the initial migration.
4. **Incremental Step-by-Step Verification (NON-NEGOTIABLE):** Never implement large untested batches in parallel. Build one small phase/step at a time—setting up, testing, and verifying (`tsc --noEmit`, unit tests, lint, and/or build as applicable) before advancing to the next step so defects are caught immediately.
5. **Verification Gate:** Before marking any feature slice complete, TypeScript (`tsc --noEmit`), ESLint, unit/integration tests for core libraries (`ai.ts`, `storage.ts`, rate-limiter, search query builder), and a production build (`next build`) MUST pass.
6. **Commit Message Handoff (NON-NEGOTIABLE):** After completing and verifying every phase/task checkpoint, ALWAYS provide a concise, copy-paste-ready conventional commit message summarizing the implemented changes before moving to the next phase.

## Governance

This Constitution supersedes ad-hoc design choices and informal defaults. Any deviation from these principles (e.g., adding an external queue, changing embedding dimensions from `1536`, or introducing a new database client) requires an explicit Constitutional Amendment documented and approved by the project owner prior to implementation.

**Version**: 1.0.0 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-13
