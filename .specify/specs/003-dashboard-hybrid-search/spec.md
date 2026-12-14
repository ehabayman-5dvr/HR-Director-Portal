# Feature Specification: CV Library Dashboard & Zero-LLM Hybrid Search

**Feature Branch**: `003-dashboard-hybrid-search`

**Created**: 2026-12-09

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, and `Resources/Frontend-Code-References/3 · Dashboard — CV library-html/Dashboard.dc.html`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse All Uploaded CVs in List or Card View (Priority: P1)

An authenticated HR user opens `/dashboard` and immediately sees all uploaded CVs unfiltered and sorted newest-first, along with summary stats (`N CVs in the library`, `X new today`, `Y need a quick check`), and can toggle cleanly between **List View** (compact table matching `Dashboard.dc.html`) and **Card View** (visual scan cards).

**Why this priority**: Core daily workspace for HR users to scan incoming CVs at a glance.

**Independent Test**: Load `/dashboard` with seeded documents across multiple statuses (`completed`, `needs_review`, `processing`, `failed`), verify newest-first default ordering, accurate header counts, List/Card toggle persistence, and pagination.

**Acceptance Scenarios**:

1. **Given** an authenticated HR user visits `/dashboard` with no active filters, **When** the page renders, **Then** all documents are fetched server-side via Drizzle sorted by `uploaded_at DESC` with zero AI/OpenAI API calls.
2. **Given** a document has `candidate_name = null`, **When** rendered in List or Card view, **Then** the UI falls back cleanly to `file_name` and displays `"Not detected"` styling (dashed amber pill) for null seniority/experience.
3. **Given** an HR user clicks the List/Card view toggle, **When** switched to Card view, **Then** documents render as responsive scan cards showing candidate name/filename, file type badge, top job category/seniority/experience badges, status indicator, upload date, and quick actions (Preview, Edit Tags, Download, Delete, Retry if failed).

---

### User Story 2 - Combinable SQL Filtering & Active Filter Chips (Priority: P1)

An HR user narrows the CV Library using combinable filter controls—**Specialization (Job Category)**, **Seniority**, **Experience Range**, **Skills**, **Uploaded Date**, and **Status** (`all`, `needs_review`, `processing`, `failed`, `completed`)—sees active filter chips with individual `×` removal and a **Clear all** action, and receives instant pure-SQL results via Drizzle.

**Why this priority**: Enables fast, deterministic, zero-cost narrowing of large candidate pools.

**Independent Test**: Apply Specialization + Seniority + Experience Range filters simultaneously, verify URL search params sync (shareable/refresh-safe), verify accurate filtered count (`X of Y CVs`), and confirm zero OpenAI API calls occur.

**Acceptance Scenarios**:

1. **Given** an HR user selects `Specialization = UI/UX Design` and `Experience = 2–9 yrs`, **When** filters apply, **Then** active filter chips render above the table, filter button badges reflect active counts, and Drizzle returns only matching rows using GIN (`arrayContains`/`arrayOverlaps`) and B-tree (`gte`/`lte`/`eq`) predicates.
2. **Given** multiple filters are active, **When** the user clicks `×` on one chip or clicks **Clear all**, **Then** the URL query params and results update immediately.

---

### User Story 3 - Zero-LLM Semantic Search Combined with Filters (Priority: P1)

An HR user types a natural-language query into the search bar (e.g., *"Unity VR multiplayer developer"*), optionally combined with structured filters. The backend embeds the query text once via `embedText()` and executes a single hybrid Drizzle query applying hard `WHERE` filters first and ordering surviving rows by `cosineDistance(documents.summaryEmbedding, queryVector)`.

**Why this priority**: Delivers intelligent meaning-based candidate matching (including English/Arabic cross-lingual matching) with instant latency and zero LLM calls at search time.

**Independent Test**: Enter a semantic query into the search bar alongside a Seniority filter, confirm `embedText()` is called once (zero chat/LLM calls), and verify matching candidates are ranked by vector similarity.

**Acceptance Scenarios**:

1. **Given** an HR user enters a search query and presses Enter (or after debounce), **When** `GET /api/documents` runs, **Then** the query is embedded via `embedText()` and surviving rows are ordered by `asc(cosineDistance(summary_embedding, queryVector))` with `uploaded_at DESC` as tie-breaker.
2. **Given** a document is still `processing` or `failed` (so `summary_embedding IS NULL`), **When** a semantic search runs, **Then** unembedded rows do not crash the query (excluded from vector similarity results or ranked after embedded matches without error).

---

### User Story 4 - Live Status Polling, Retry & Empty/Error States (Priority: P2)

While any visible document in the Dashboard is in `processing` state, the UI automatically polls lightweight status updates until processing settles. Failed documents surface a clear error indicator and a one-click **Retry** action. Empty states clearly distinguish between "No CVs uploaded yet" and "No CVs match your filters/search".

**Why this priority**: Keeps the HR dashboard live and resilient without requiring manual page refreshes or WebSocket infrastructure.

**Independent Test**: Upload a CV, observe `processing` badge auto-transition to `completed`/`needs_review` via polling without refreshing the page; trigger a `failed` row and click **Retry** to verify recovery.

**Acceptance Scenarios**:

1. **Given** at least one document in the current Dashboard view has `processing_status = 'processing'`, **When** 3 seconds elapse, **Then** the client polls `GET /api/documents` (or lightweight status endpoint) and stops polling automatically once zero visible documents are `processing`.
2. **Given** a document has `processing_status = 'failed'`, **When** the HR user clicks **Retry**, **Then** `POST /api/documents/[id]/retry` is invoked, the row optimistically transitions to `processing`, and polling resumes until completion.

---

### Edge Cases

- What happens when `embedText()` fails transiently during semantic search? Show a non-destructive inline search warning with a retry option (or fall back gracefully to keyword matching on `candidate_name`/`file_name`/`summary` while informing the user).
- What happens when the user types whitespace-only text in the search bar? Treat as empty search (Mode A pure SQL) without calling `embedText()`.
- What happens when pagination is on page 3 and the user applies a new filter? Reset `page` to `1` automatically so the user never lands on an empty out-of-range page.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `/dashboard` MUST implement the visual layout of `3 · Dashboard — CV library-html/Dashboard.dc.html` (header stats bar, `Upload CVs` CTA, search & filter bar, active filter chips row, result count + sort selector + List/Card view toggle, and table/card grid with pagination).
- **FR-002**: `GET /api/documents` (protected by `requireHrUser()`) MUST support combinable query params: `q` (semantic search), `jobCategories[]`, `seniority[]`, `minExperience`, `maxExperience`, `skills[]`, `status`, `uploadedFrom`, `uploadedTo`, `sort` (`newest` | `oldest` | `experience_desc`), `page`, and `limit` (default `25`).
- **FR-003**: Search query builder (`src/lib/search.ts`) MUST execute Mode A (pure Drizzle SQL, zero AI calls) when `q` is empty, and Mode B (single `embedText(q)` + Drizzle `WHERE` + `asc(cosineDistance(...))`, zero LLM calls) when `q` is non-empty.
- **FR-004**: Dashboard MUST provide a separate filter-options endpoint or Server Component query returning distinct available `job_categories` and top `skills` from PostgreSQL so filter dropdowns reflect real library data.
- **FR-005**: List View MUST display: Candidate (avatar initials + `candidate_name` or `file_name` fallback + `current_title`), Specialization (color-coded dot + primary category + `+N` badge), Seniority (color-coded pill matching `Dashboard.dc.html`), Experience (years + progress bar), Uploaded (relative + formatted date), Status indicator (surfaced clearly for `processing`, `needs_review` with hover/badge summary of `review_reasons`, and `failed`), and Actions (Open CV, Edit Tags, Download, Delete, Retry if failed). Flagged (`needs_review`) CVs MUST remain visible in the default Dashboard list and fully searchable/filterable by their extracted fields.
- **FR-006**: Dashboard MUST provide a route-level `app/dashboard/loading.tsx` skeleton (stats header + filter toolbar + 10-row List/Card skeleton matching exact column grid geometry for zero CLS), apply a `150ms` anti-flash threshold on in-page filter/search refetches (dimming current rows if `< 150ms`, swapping to view-matched List or Card skeletons if slower) using theme-aware `--s3` tokens with `aria-busy="true"` and `prefers-reduced-motion` support, and render distinct empty states for zero total documents vs. zero matching filter/search results.
- **FR-007**: Client state MUST sync active filters, search query, sort, and page with URL query parameters, and automatically poll every 3 seconds ONLY while any visible document is `processing`.

### Key Entities

- **`documents`**: Queried via Drizzle with GIN indexes on `job_categories` and `skills`, B-tree indexes on `seniority_level`, `experience_years`, `processing_status`, `uploaded_at`, and HNSW `vector_cosine_ops` index on `summary_embedding`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Pure SQL filter browsing (`q` empty) completes in under 150 ms with zero external AI network calls.
- **SC-002**: Semantic search (`q` non-empty) makes at most 1 embedding API call (`text-embedding-3-small`) and 0 LLM chat completion calls per search.
- **SC-003**: Switching between List View and Card View preserves all active filters, search results, and pagination without losing user context.
- **SC-004**: Processing status updates appear automatically on `/dashboard` within 5 seconds of background job completion without a manual browser refresh.

## Assumptions

- Bulk multi-row selection actions (checkboxes for bulk delete/bulk tag editing) are deferred to Phase 2 per `SPEC.md` Section 7; V1 focuses on clean single-document actions.
- Default page size is 10 or 25 rows with a rows-per-page selector (`10`, `25`, `50`).
