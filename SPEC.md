# HR Director (5D Talent): Document Intelligence Portal & Dashboard

> **Document Purpose:** Master functional and technical specification for AI coding agents and `spec-kit` (Spec-Driven Development) workflows.
>
> **Architecture:** Standalone Next.js (App Router, strict TypeScript) web application hosted on **Vercel**, backed by **Supabase** (PostgreSQL + `pgvector`, Private Storage, Invite-Only Google Auth), **Drizzle ORM** for all database access, Next.js native `after()` for non-blocking background jobs, and the official **OpenAI SDK** (`openai`) wrapped in a provider-agnostic AI service module (`src/lib/ai.ts`).

## 1. Project Constitution & Core Principles

Any implementation, plan, or task generated from this spec **must** adhere to these non-negotiable rules:

1. **PostgreSQL & Drizzle ORM as the Single Source of Truth:** All document metadata, structured tags, allowlist records, rate-limit buckets, processing states, and vector embeddings live in PostgreSQL (`public` schema, with `pgvector`). All database queries and migrations **must** be written using **Drizzle ORM** (`drizzle-orm` / `drizzle-kit`) over standard `DATABASE_URL` / `DIRECT_URL` connection strings.

2. **Strict Cloud & AI Portability (No Vendor Lock-In):**

   * **Database:** Do **not** use `@supabase/supabase-js` (`supabase.from()`, `supabase.rpc()`) for any database queries, do **not** write Supabase-specific SQL RPC functions, and do **not** reference Supabase's internal `auth.users` schema in foreign keys. `@supabase/supabase-js` is strictly restricted to **Auth** and **Storage**.

   * **Storage:** Store **relative object keys** (e.g., `originals/uuid.pdf`, `originals/uuid.docx`) in PostgreSQL—never full `supabase.co` URLs. Encapsulate all file storage operations (`uploadFile`, `getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, `deleteFile`) inside `src/lib/storage.ts` so migrating to DigitalOcean Managed PostgreSQL + Spaces later requires zero query rewrites.

   * **Original-Format Retention:** Keep uploaded `.pdf`, `.doc`, and `.docx` files as-is in private storage—do **not** convert DOC/DOCX files to PDF server-side. Preview each format natively in-app (inline PDF via signed URL, sanitized HTML for DOCX, extracted text for DOC, plus original download).

   * **AI Provider:** Do **not** scatter direct OpenAI SDK calls across routes or workers. Encapsulate all LLM and embedding calls inside `src/lib/ai.ts` (`extractCvMetadata`, `embedText`) using the official `openai` SDK for V1, so swapping or extending to other providers (e.g., Gemini) later is a single-file change.

3. **No Hallucinated Candidate Data & Placeholder Normalization:** If `candidate_name`, `current_title`, `candidate_email`, `candidate_phone`, `seniority_level`, `experience_years`, `education`, `location`, `job_categories`, or `skills` cannot be confidently determined from a CV, the field **must** be stored as `null` (or `[]` for arrays)—never invented. Empty or placeholder strings (`"N/A"`, `"none"`, `"not specified"`, `"unknown"`, whitespace-only) **must** be normalized to `null` (or stripped from arrays) before persistence and review-gate evaluation.

4. **Human-in-the-Loop Control & Edit Preservation:** Automatically extracted fields are assistive, not final. HR users must be able to manually add, edit, or remove any tag/metadata field, and edits must persist cleanly in SQL, record modified field names in `edited_fields` so re-processing/re-embedding never silently overwrites manual corrections, and trigger background re-embedding.

5. **Strict PII & File Privacy:** CVs contain sensitive personal data. Original files must be stored in private storage buckets (never public URLs) and served exclusively via short-lived signed URLs behind invite-only HR authentication. Public rate limiting must hash client IPs with a secret server salt (`RATE_LIMIT_SALT`, HMAC-SHA256)—never persisting raw IP addresses.

6. **Zero-LLM Instant Search & Browsing:** Standard filter browsing executes as pure SQL via Drizzle. Semantic search embeds the query once via `embedText()` and ranks filtered results via `pgvector` (`cosineDistance`) in the same Drizzle query—**no LLM call is made at search time**.

7. **Non-Blocking Async Processing:** Public and HR uploads must never block the UI. Extraction, classification, and embedding run asynchronously via Next.js native `after()` with clear state tracking (`uploading` -> `processing` -> `completed` | `needs_review` | `failed`) and manual retry support for failures in the HR Dashboard.

## 2. Product Overview & Website Structure

**HR Director (5D Talent)** is a standalone, greenfield web application with its own authentication, navigation shell, and 5D Talent dark/light design system. All authorized HR users share a single workspace and document collection.

It consists of four core areas:

| Section | Access | Purpose | Primary User Actions |
| ----- | ----- | ----- | ----- |
| **1. Public Careers Intake (`/`)** | Public (IP Rate-Limited) | External candidate entry point for submitting a CV. | Drag-and-drop or browse a **single** file (`PDF`, `DOC`, `DOCX` <= 5 MB), see a plain **"Done"** confirmation (no reference number, no internal AI processing states) with an **"Upload another CV"** button, or click **HR login**. |
| **2. HR Authentication (`/login`)** | Public -> Invite-Only | Protects candidate PII and HR tools via invite-only Google OAuth. | Sign in with an allowlisted Google account, view inline "Access Restricted — Invite Only" if unauthorized, sign out. |
| **3. Document Dashboard (`/dashboard`)** | Invite-Only HR | Central workspace for browsing, searching, uploading, and managing all CVs. | View all CVs by default (newest first), switch between List and Card views, apply combinable filters, run semantic search, batch-upload CVs (exempt from public rate limits), edit tags, retry failed jobs, permanently delete with confirmation. |
| **4. Full-Screen CV View (`/cv/[id]`)** | Invite-Only HR | Split-screen candidate inspection and native document preview. | Inspect candidate profile, skills, confidence %, and contact info; navigate Previous/Next CV; preview original `.pdf`, `.docx`, or `.doc` inline; download original; edit tags; permanently delete. |

## 3. Functional Requirements

| ID | Priority | Requirement |
| ----- | ----- | ----- |
| **FR-00** | Must Have | Provide standalone **invite-only Google OAuth** via Supabase Auth, gated by an `allowed_users` whitelist table in PostgreSQL (checked via Drizzle in server auth/middleware) so non-invited Google accounts are immediately signed out and shown an inline "Access Restricted — Invite Only" notice. |
| **FR-01** | Must Have | Provide a **Public Careers CV submission page (`/`)** supporting **single-file** upload per submission (no multi-select), plain **"Done"** confirmation (no reference number, no internal AI processing states shown) with an **"Upload another CV"** button, protected by an env-configurable hashed-IP rate limit (`PUBLIC_UPLOAD_RATE_LIMIT_MAX` / `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES`, `0` to disable) backed by PostgreSQL via Drizzle. |
| **FR-02** | Must Have | Support uploading **PDF, DOC, and DOCX** files with a **5 MB maximum file size** (`5,242,880` bytes) and magic-byte validation enforced on both client and server. |
| **FR-03** | Must Have | Provide an authenticated **HR multi-file batch upload** flow from `/dashboard` (exempt from public IP rate limiting) with distinct per-file indicators for **upload progress (%)** and **AI processing status**. |
| **FR-04** | Must Have | Asynchronously process each file via Next.js `after()`: keep the original `.pdf`, `.doc`, or `.docx` untouched in private storage (`originals/{uuid}.{ext}`), create a persistent `documents` record via Drizzle, and run AI extraction + embedding without converting DOC/DOCX to PDF. |
| **FR-05** | Must Have | Automatically classify each CV via `extractCvMetadata()` (backed by OpenAI Structured Outputs) into typed JSON metadata (`candidate_name`, `current_title`, `candidate_email`, `candidate_phone`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `education`, `location`, `summary`, `confidence`, `needs_review`). |
| **FR-06** | Must Have | Display all uploaded documents in `/dashboard` by default (unfiltered, sorted by newest upload), falling back to `file_name` whenever `candidate_name` is `null`. |
| **FR-07** | Must Have | Support combinable metadata filters **and** a semantic search bar powered by hybrid Drizzle SQL + `pgvector` ranking (Option A: no LLM call at search time). |
| **FR-08** | Must Have | Allow toggling between **List View** (compact table) and **Card View** (visual scan cards) while preserving filters, search query, and pagination. |
| **FR-09** | Must Have | Support native **in-page document preview** on `/cv/[id]` for all uploaded formats (inline PDF via short-lived signed URL, sanitized `mammoth` HTML for DOCX, extracted `word-extractor` text for DOC, plus original file download) and **permanent deletion** (storage object + DB row) with explicit confirmation modal. |
| **FR-10** | Must Have | Allow HR users to manually edit, add, or remove extracted tags/fields via Drizzle with optimistic UI updates; trigger a background re-embed via `after()` + `embedText()` on save. |
| **FR-11** | Should Have | Clearly surface `processing`, `needs_review`, and `failed` states in the HR Dashboard with automatic lightweight polling while any visible document is `processing` and a manual **Retry** action (`POST /api/documents/[id]/retry`) for failed jobs. |
| **FR-12** | Could Have | Display classification confidence scores (shown in `/cv/[id]`) and an optional, on-demand **"Explain Match"** / **"Compare Top Candidates"** AI action. |

## 4. Technical Architecture & Pipelines

### 4.1 Tech Stack & Modularity Boundaries

* **Framework:** Next.js (App Router, strict TypeScript) hosted on Vercel.
* **Database & ORM:** PostgreSQL with `pgvector` extension, accessed **exclusively** via **Drizzle ORM** (`drizzle-orm` + `postgres` driver) using `DATABASE_URL` (transaction pooler for runtime) and `DIRECT_URL` (for `drizzle-kit` migrations).
* **Auth & File Storage:** Supabase Auth (Google OAuth) and private Supabase Storage, isolated inside `src/lib/auth.ts` and `src/lib/storage.ts`.
* **Background Execution:** Next.js native `after()` for non-blocking ingestion and re-embedding without external queue infrastructure.
* **AI Layer (`src/lib/ai.ts`):** Official **OpenAI SDK** (`openai`) encapsulated behind clean, provider-agnostic helper functions (`extractCvMetadata` and `embedText`) using a configurable extraction model env var (`OPENAI_EXTRACTION_MODEL`, defaulting to `gpt-6-luna`, with Zod Structured Outputs) and `OPENAI_EMBEDDING_MODEL` (defaulting to `text-embedding-3-small`, `1536` dimensions) for multilingual embeddings. Pure Node.js parsers (`mammoth` for `.docx`, `word-extractor` for `.doc`) extract text for Word documents before calling the configured extraction model.

### 4.2 AI Service Abstraction (`src/lib/ai.ts`)

All routes and background tasks must call **only** the exported helper functions in `src/lib/ai.ts`. This isolates OpenAI SDK details so additional providers (e.g., Gemini) can be added or swapped later via environment config without touching application logic.

#### Confidence Grading Rubric, Normalization & Deterministic `needs_review` + `review_reasons`
1. **Placeholder Normalization (Pre-Gate):** Before evaluating review rules or persisting, normalize every extracted string field: trim whitespace and convert placeholder values (`"n/a"`, `"na"`, `"none"`, `"null"`, `"not specified"`, `"unknown"`, `"-"`) to `null`, and strip empty/placeholder items from `job_categories`, `skills`, and `languages`.
2. **Prompt Rubric (`confidence` from `0.0` to `1.0`):**
   * `0.85 – 1.00`: Clear `candidate_name`, `current_title` (or explicit student/intern status), at least one contact method (`candidate_email` or `candidate_phone`), `location`, explicit job titles, clear employment start/end dates, and unambiguous technical skills.
   * `0.60 – 0.84`: All required identity/contact fields (`candidate_name`, `current_title` for non-students/non-interns, email or phone, `location`) present, with minor inference required (e.g., inferring seniority from project scope or estimating ongoing `"Present"` roles).
   * `< 0.60`: Missing any required identity/contact field (`candidate_name`, `current_title` for graduated/non-intern candidates, both `candidate_email` and `candidate_phone` missing, or `location`), missing or conflicting employment dates, blurry/scanned OCR text, or vague role details.
3. **Deterministic Backend Enforcement & `review_reasons`:** Regardless of the LLM's boolean output, `extractCvMetadata()` **must** compute structured `review_reasons` and enforce `needs_review` in TypeScript. Explicit students/undergrads/interns (`is_student_or_intern === true || seniority_level === 'Intern'`) are exempt from the `missing_current_title` trigger (and `experience_years === 0` is valid); graduated/non-intern candidates without `current_title` are flagged for review:
   ```typescript
   const isStudentOrIntern =
     normalized.is_student_or_intern || normalized.seniority_level === 'Intern';
   const hasContact = Boolean(normalized.candidate_email || normalized.candidate_phone);

   const reviewReasons: string[] = [];
   if (normalized.needs_review) reviewReasons.push('model_flagged');
   if (normalized.confidence < 0.70) reviewReasons.push('low_confidence');
   if (!normalized.candidate_name) reviewReasons.push('missing_name');
   if (!normalized.current_title && !isStudentOrIntern) reviewReasons.push('missing_current_title');
   if (!hasContact) reviewReasons.push('missing_contact');
   if (!normalized.location) reviewReasons.push('missing_location');
   if (normalized.experience_years === null) reviewReasons.push('missing_experience');
   if (normalized.job_categories.length === 0) reviewReasons.push('missing_category');

   const needsReview = reviewReasons.length > 0;
   ```
   Flagged CVs (`processing_status = 'needs_review'`) still appear in the Dashboard and remain fully searchable and filterable by all extracted fields.

```typescript
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

export const CvExtractionSchema = z.object({
  candidate_name: z.string().nullable(),
  current_title: z.string().nullable(),
  is_student_or_intern: z.boolean(),
  candidate_email: z.string().nullable(),
  candidate_phone: z.string().nullable(),
  job_categories: z.array(z.string()),
  seniority_level: z.enum(['Intern', 'Junior', 'Mid Level', 'Senior', 'Lead']).nullable(),
  experience_years: z.number().int().nullable(),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  education: z.string().nullable(),
  location: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  needs_review: z.boolean(),
  summary: z.string(),
});

export type CvExtractionResult = z.infer<typeof CvExtractionSchema> & {
  review_reasons: string[];
};
export type SupportedFileType = 'pdf' | 'doc' | 'docx';

export interface AIProvider {
  extractCvMetadata(
    fileBuffer: Buffer,
    fileName: string,
    fileType: SupportedFileType
  ): Promise<CvExtractionResult>;
  embedText(text: string): Promise<number[]>;
}
```

* **PDF Handling:** Send `fileBuffer` directly as a multimodal file part (`type: 'file'`, `data:application/pdf;base64,...`) to `process.env.OPENAI_EXTRACTION_MODEL ?? 'gpt-6-luna'` so multi-column layouts, scanned PDFs/OCR, and Arabic/English CVs are handled natively.
* **DOCX / DOC Handling:** Extract text in pure Node.js (`mammoth.extractRawText()` for `.docx`, `word-extractor` for `.doc`) and pass the extracted text to `process.env.OPENAI_EXTRACTION_MODEL ?? 'gpt-6-luna'` with the identical system prompt and `zodResponseFormat(CvExtractionSchema, 'cv_extraction')`.

### 4.3 Authentication, Access Control & Public Rate Limiting

* **HR Provider:** Supabase Auth with Google OAuth.
* **Invite-Only Enforcement:** Maintain `public.allowed_users` (`email TEXT PRIMARY KEY`, `role`, `created_at`). Verify membership using a Drizzle query in `requireHrUser()` on OAuth callback, protected Server Components/layouts, and all `/api/documents/*` routes. Any Google account not on the allowlist is immediately signed out and redirected to `/login?error=access_restricted`.
* **Shared Workspace:** All allowlisted HR users have full read/write access to the shared `documents` collection.
* **Public Careers Rate Limiting:** `POST /api/public/upload` checks `public.public_upload_rate_limits` via Drizzle using an HMAC-SHA256 hash of the client IP keyed with a secret server salt (`RATE_LIMIT_SALT`):
  * Configured via `PUBLIC_UPLOAD_RATE_LIMIT_MAX` (default `5`) and `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES` (default `60`).
  * Setting either variable to `0` disables rate limiting completely.
  * Exceeding the limit returns `429 Too Many Requests` before touching storage or OpenAI.
  * Authenticated HR uploads (`POST /api/documents/upload`) are completely exempt.

### 4.4 Asynchronous Ingestion Pipeline

Each uploaded file transitions through a strict internal state machine (never exposed on the Public Careers UI):

`uploading` $\rightarrow$ `processing` $\rightarrow$ `completed` | `needs_review` | `failed`

1. **Receive & Store:** Validate file type (`pdf`, `doc`, `docx`), magic bytes, and size ($\le 5\text{ MB}$). Upload the original binary via `storage.uploadFile()` using a relative path (`originals/{uuid}.{ext}`), insert a `documents` row via Drizzle with `processing_status = 'processing'` and `source` (`'careers_page'` or `'hr_dashboard'`), schedule background processing via Next.js `after()`, and return `202 Accepted` immediately.
2. **Parse & Classify (in `after()`):** Pass the original file buffer (`pdf`, `doc`, or `docx`) to `extractCvMetadata(buffer, fileName, fileType)`.
3. **Composite Embedding Generation:** Concatenate the clean extracted fields (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `skills`, `languages`, `summary`) into a single normalized string and call `embedText()` to generate **one** `1536`-dimension vector.
4. **Persist & Publish (Preserving Manual Edits):** Update the `documents` row via Drizzle with typed columns, `review_reasons`, `raw_extraction`, and `summary_embedding`. On re-processing/retry, preserve any field listed in `edited_fields` (merging AI output only into non-edited fields) and re-evaluate `review_reasons` against the merged record. Set `processing_status = 'needs_review'` if `needs_review === true`; otherwise set to `'completed'`.
5. **Failure Handling:** On any parsing, storage, or API error, set `processing_status = 'failed'`, store `error_message`, and expose a **Retry** button (`POST /api/documents/[id]/retry`) in the HR Dashboard. Never silently drop a file.

### 4.5 Re-Embedding on Manual Edit

When an HR user updates tags or metadata via the Dashboard or CV View (FR-10):

1. Update the relational columns immediately via Drizzle in PostgreSQL, append the modified field names to `edited_fields` (deduplicated) so future re-processing never overwrites manual HR corrections, and transition `processing_status` from `'needs_review'` to `'completed'` (clearing `review_reasons`) when `needs_review` is cleared.
2. Schedule a lightweight background task via Next.js `after()` to regenerate the composite string from the current SQL columns via `embedText()` and update `summary_embedding` so semantic search stays in sync with manual edits.

### 4.6 Permanent Deletion

When an HR user confirms deletion of a document:

1. Delete the original file (`storage_key`) via `storage.deleteFile()` (treating already-missing storage objects as idempotent).
2. Permanently delete the row from the `documents` table via Drizzle.

### 4.7 Hybrid Search & Filter UX (Option A — Zero-LLM Search)

The Dashboard supports two seamless modes backed by a **single Drizzle query** (`src/lib/search.ts`):

* **Mode A — Filter Browsing (Pure SQL):** User selects combinable filters (Job Category/Specialization, Seniority, Experience Range, Skills, Upload Date, Status). Zero API calls to any AI service. Results are filtered via Drizzle `and(...)` conditions and sorted by `desc(documents.uploadedAt)` (or selected sort order).
* **Mode B — Semantic Search (Drizzle SQL + `pgvector`):** User types a query into the search bar (e.g., *"Unity VR multiplayer developer"*), optionally combined with UI filters.
  1. Embed the search text once via `embedText(query)` (no LLM call).
  2. Execute the hybrid Drizzle query: apply hard `WHERE` filters first (excluding rows with null `summary_embedding` from vector ranking), then order surviving rows by `asc(cosineDistance(documents.summaryEmbedding, queryVector))`.

## 5. Data Models & Schemas

### 5.1 LLM Structured Extraction Example

```json
{
  "candidate_name": "Sara Ahmed",
  "current_title": "Senior Product Designer",
  "candidate_email": "sara.ahmed@gmail.com",
  "candidate_phone": "+20 10 4821 7730",
  "job_categories": ["UI/UX Design"],
  "seniority_level": "Senior",
  "experience_years": 9,
  "skills": ["Figma", "Prototyping", "User Research", "Design Systems"],
  "languages": ["Arabic", "English"],
  "education": "B.Sc., German University in Cairo",
  "location": "Cairo, Egypt",
  "confidence": 0.94,
  "needs_review": false,
  "summary": "Senior Product Designer with 9 years of experience leading dashboard redesigns and Figma design systems."
}
```

*Allowed `seniority_level` enum:* `Intern`, `Junior`, `Mid Level`, `Senior`, `Lead`, `null`.
*Rule:* If `experience_years`, `seniority_level`, or candidate contact/identity fields cannot be reliably inferred from the CV, return `null` (and set `needs_review: true` when experience/seniority/categories are uncertain).

### 5.2 Drizzle ORM Schema (`src/db/schema.ts`)

```typescript
import {
  pgTable,
  uuid,
  text,
  bigint,
  integer,
  real,
  boolean,
  jsonb,
  timestamp,
  vector,
  index,
} from 'drizzle-orm/pg-core';

// Invite-only whitelist for Google OAuth (lives in public schema for easy pg_dump portability)
export const allowedUsers = pgTable('allowed_users', {
  email: text('email').primaryKey(),
  role: text('role').notNull().default('hr_user'), // 'admin' | 'hr_user'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Hashed-IP sliding window rate limiter for public Careers uploads (no raw IP PII stored)
export const publicUploadRateLimits = pgTable(
  'public_upload_rate_limits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ipHash: text('ip_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_rate_limits_ip_created').on(table.ipHash, table.createdAt.desc()),
  ]
);

// Core documents table
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uploadedByEmail: text('uploaded_by_email').notNull(), // HR email or 'public:careers' (decoupled from auth.users)
    source: text('source').notNull().default('hr_dashboard'), // 'careers_page' | 'hr_dashboard'
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(), // 'pdf' | 'doc' | 'docx'
    fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }).notNull(), // <= 5242880 (5 MB)
    storageKey: text('storage_key').notNull(), // Relative path: e.g. 'originals/uuid.pdf'

    // Processing State Machine: 'processing' | 'completed' | 'needs_review' | 'failed'
    processingStatus: text('processing_status').notNull().default('processing'),
    errorMessage: text('error_message'),

    // Extracted & User-Editable Candidate Identity & Contact
    candidateName: text('candidate_name'),
    currentTitle: text('current_title'),
    candidateEmail: text('candidate_email'),
    candidatePhone: text('candidate_phone'),
    education: text('education'),
    location: text('location'),

    // Extracted & User-Editable Structured Metadata
    jobCategories: text('job_categories').array().notNull().default([]),
    seniorityLevel: text('seniority_level'),
    experienceYears: integer('experience_years'),
    skills: text('skills').array().notNull().default([]),
    languages: text('languages').array().notNull().default([]),
    summary: text('summary'),
    confidence: real('confidence'),
    needsReview: boolean('needs_review').notNull().default(false),
    reviewReasons: text('review_reasons').array().notNull().default([]),
    editedFields: text('edited_fields').array().notNull().default([]),
    rawExtraction: jsonb('raw_extraction'),

    // Semantic Search Vector (locked to 1536 dimensions)
    summaryEmbedding: vector('summary_embedding', { dimensions: 1536 }),

    // Timestamps
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_documents_job_categories').using('gin', table.jobCategories),
    index('idx_documents_skills').using('gin', table.skills),
    index('idx_documents_seniority').on(table.seniorityLevel),
    index('idx_documents_experience').on(table.experienceYears),
    index('idx_documents_status').on(table.processingStatus),
    index('idx_documents_uploaded_at').on(table.uploadedAt.desc()),
    index('idx_documents_embedding').using('hnsw', table.summaryEmbedding.op('vector_cosine_ops')),
  ]
);
```

*(Note: Ensure `CREATE EXTENSION IF NOT EXISTS vector;` is included in the initial Drizzle migration SQL.)*

### 5.3 Hybrid Retrieval Query Pattern (Drizzle ORM)

```typescript
import { and, arrayOverlaps, asc, cosineDistance, desc, eq, gte, isNotNull, lte, inArray, SQL } from 'drizzle-orm';
import { db } from '@/db';
import { documents } from '@/db/schema';

export async function searchDocuments(params: {
  jobCategories?: string[];
  seniorityLevels?: string[];
  minExperience?: number;
  maxExperience?: number;
  skills?: string[];
  status?: string;
  uploadedFrom?: Date;
  uploadedTo?: Date;
  queryEmbedding?: number[];
  limit?: number;
  offset?: number;
}) {
  const filters: SQL[] = [];

  if (params.jobCategories?.length) filters.push(arrayOverlaps(documents.jobCategories, params.jobCategories));
  if (params.seniorityLevels?.length) filters.push(inArray(documents.seniorityLevel, params.seniorityLevels));
  if (params.minExperience !== undefined) filters.push(gte(documents.experienceYears, params.minExperience));
  if (params.maxExperience !== undefined) filters.push(lte(documents.experienceYears, params.maxExperience));
  if (params.skills?.length) filters.push(arrayOverlaps(documents.skills, params.skills));
  if (params.status) filters.push(eq(documents.processingStatus, params.status));
  if (params.uploadedFrom) filters.push(gte(documents.uploadedAt, params.uploadedFrom));
  if (params.uploadedTo) filters.push(lte(documents.uploadedAt, params.uploadedTo));
  if (params.queryEmbedding) filters.push(isNotNull(documents.summaryEmbedding));

  const orderBy = params.queryEmbedding
    ? [asc(cosineDistance(documents.summaryEmbedding, params.queryEmbedding)), desc(documents.uploadedAt)]
    : [desc(documents.uploadedAt)];

  return db
    .select({
      id: documents.id,
      fileName: documents.fileName,
      fileType: documents.fileType,
      source: documents.source,
      candidateName: documents.candidateName,
      currentTitle: documents.currentTitle,
      jobCategories: documents.jobCategories,
      seniorityLevel: documents.seniorityLevel,
      experienceYears: documents.experienceYears,
      skills: documents.skills,
      summary: documents.summary,
      processingStatus: documents.processingStatus,
      confidence: documents.confidence,
      needsReview: documents.needsReview,
      reviewReasons: documents.reviewReasons,
      uploadedAt: documents.uploadedAt,
    })
    .from(documents)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(...orderBy)
    .limit(params.limit ?? 25)
    .offset(params.offset ?? 0);
}
```

## 6. UI / UX Specifications

*(Visual blueprints live in `Resources/Frontend-Code-References/` screens 1 through 5.)*

### 6.1 Application Shell & 5D Talent Design System

* **Theme:** Dark mode default (`#09090B` canvas, `#121215` / `#17171B` / `#1F1F24` surfaces, `#26262C` borders, `#FF4D89` / `#D9124F` rose brand accents) with a user-toggleable Light mode (`#F5F5F7` canvas, `#FFFFFF` surfaces, `#D4124F` / `#D9124F` accents) persisted across reloads.
* **Typography & Assets:** `Space Grotesk` (display headings), `Inter` (UI body), and `JetBrains Mono` (file badges, metadata pills), plus the 5DVR light/dark logo assets.
* **HR Login (`/login` — Screen 2):** Split-screen showcase on the left ("Every CV, read and sorted before you open it") + "Continue with Google" OAuth card on the right, with an inline **"Access Restricted — Invite Only"** state for non-allowlisted Google accounts and a link back to the Careers page.
* **Persistent HR Header:** 64px top bar switching between **CV Library** (`/dashboard`) and **Careers page** (`/`), Dark/Light theme toggle, and signed-in HR user avatar/menu with Sign Out.
* **Skeleton Loading Standard:** All data-driven HR views MUST implement geometry-matched, zero-CLS skeletons using theme-aware surface tokens (`--s3`: `#1F1F24` dark / `#EFEFF3` light) with `aria-busy="true"` and `prefers-reduced-motion` support:
  * Route-level `app/dashboard/loading.tsx` (stats bar + filter toolbar + 10-row List/Card skeleton) and `app/cv/[id]/loading.tsx` (split-screen sidebar + document paper canvas skeleton).
  * In-page Dashboard filter/search refetches apply a `150ms` anti-flash threshold (dimming previous rows briefly if `< 150ms`, swapping to view-matched List or Card skeletons if slower).
  * `/cv/[id]` renders a document canvas skeleton while signed PDF URLs or sanitized DOCX HTML / DOC text loads.

### 6.2 Public Careers Upload Page (`/` — Screen 1)

* Single-file drag-and-drop zone + file picker (`PDF`, `DOC`, `DOCX` up to **5 MB**; multi-select disabled).
* Client-side and server-side validation with clear inline error messages (including `429` rate-limit feedback).
* Plain **"Done"** confirmation screen with **no reference number**, **no internal AI processing states**, and an **"Upload another CV"** button.

### 6.3 Document Dashboard (`/dashboard` — Screen 3)

* **Default State:** Displays all documents unfiltered, newest first, with live summary stats (`N CVs in the library`, `X new today`, `Y need a quick check`).
* **Toolbar:** Semantic Search input, combinable filter controls (Specialization/Job Category, Seniority, Experience Range, Skills, Upload Date, Status), active filter chips with `×` removal and Clear All button, Sort selector, List/Card view toggle, and **Upload CVs** button (opens multi-file HR batch upload modal with distinct Upload Progress % vs AI Processing Status).
* **List View Columns:** Candidate (avatar initials + `candidate_name` or `file_name` fallback + `current_title`), Specialization, Seniority (color-coded pill), Experience (years + progress bar), Uploaded (relative + date), Status indicator (`processing`, `needs_review`, `failed`), Actions (Open CV, Edit Tags, Download, Delete, Retry if failed).
* **Card View:** Compact cards showing Candidate Name / File Name, top classification badges, Upload Date, Processing Status indicator, and quick actions.
* **Live Polling:** Automatically polls lightweight status updates every 3 seconds only while any visible document is in `processing` state.
* **Empty & Error States:** Distinct states for "No CVs uploaded yet", "No CVs match your filters/search", and "Processing failed (Retry)".

### 6.4 Full-Screen CV View, Tag Editing & Deletion (`/cv/[id]` — Screens 4 & 5)

* **Full-Screen Split View:** 64px top bar (`Back to library`, Previous/Next CV navigation, index counter, Close), left candidate profile sidebar (avatar, name/filename, title, Download CV + Edit Tags + Delete actions, 2x2 facts grid, Skills Found + confidence %, Contact info), and right inline document viewer pane (inline PDF via signed URL, sanitized `mammoth` HTML for DOCX, extracted `word-extractor` text for DOC).
* **Edit Classification Drawer/Modal:** Form bound to structured fields (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `candidate_email`, `candidate_phone`, `location`, `summary`, `needs_review`) with optimistic UI updates and background re-embedding via `after()`.
* **Delete Confirmation Modal (Screen 5):** Explicit confirmation modal warning that deletion is permanent and removes both the private storage file and database record.

## 7. Out of Scope for V1 (Phase 2 Backlog)

* Bulk tag editing and bulk deletion across multiple selected documents.
* Server-side DOC/DOCX-to-PDF conversion microservice.
* Saved filter views and candidate list exports (CSV/PDF).
* Automated duplicate-CV detection (enabled easily in Phase 2 via `summary_embedding` cosine similarity `> 0.95` on upload).
* In-app `allowed_users` admin management UI and advanced analytics dashboard.
