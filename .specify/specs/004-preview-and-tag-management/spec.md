# Feature Specification: Full-Screen CV Preview, Tag Editing & Permanent Deletion

**Feature Branch**: `004-preview-and-tag-management`

**Created**: 2026-12-09

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, and `Resources/Frontend-Code-References/4 · CV full-screen view-html/CVView.dc.html` + `5 · Upload & delete states-html/States.dc.html`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full-Screen Native Format CV Preview & Download (Priority: P1)

An authenticated HR user opens any candidate CV (`/cv/[id]`, or clicking a row/card from `/dashboard`) and views the full-screen split workspace matching `CVView.dc.html`: candidate profile & extracted metadata sidebar on the left, and the inline document viewer on the right—supporting `.pdf`, `.docx`, and `.doc` in their original formats without server-side PDF conversion—plus a **Download CV** button serving a short-lived signed URL.

**Why this priority**: Allows HR reviewers to verify AI-extracted attributes directly against the source CV without leaving the app or exposing public storage links.

**Independent Test**: Open a `.pdf`, a `.docx`, and a `.doc` record on `/cv/[id]`; confirm PDF renders inline via short-lived signed URL, DOCX renders formatted HTML in the document canvas, DOC renders extracted text in the document canvas, and **Download CV** downloads the original binary for all three formats.

**Acceptance Scenarios**:

1. **Given** an HR user opens `/cv/[id]` for a `.pdf` document, **When** the viewer loads, **Then** the server generates a short-lived signed URL (e.g., 5-minute TTL) via `storage.getSignedPreviewUrl()` and renders the PDF inline inside the viewer pane with zoom/open controls.
2. **Given** an HR user opens `/cv/[id]` for a `.docx` document, **When** the viewer loads, **Then** the document renders as clean formatted HTML (via `mammoth`) inside the white document paper canvas from `CVView.dc.html`, with a **Download CV** button for the original `.docx`.
3. **Given** an HR user opens `/cv/[id]` for a `.doc` document, **When** the viewer loads, **Then** the document renders extracted readable text (via `word-extractor`) inside the white document paper canvas with a banner noting legacy `.doc` text preview and a prominent **Download CV** button for the original `.doc`.
4. **Given** an HR user clicks **Previous CV** or **Next CV** in the top bar (or uses keyboard shortcuts), **When** navigating, **Then** the viewer transitions smoothly to the adjacent CV in the current library ordering.

---

### User Story 2 - Manual Tag & Metadata Editing with Background Re-Embedding (Priority: P1)

An HR user clicks **Edit Tags** (from `/cv/[id]` or a Dashboard row/card) to open an accessible slide-over drawer/modal bound to the candidate's structured fields (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `candidate_email`, `candidate_phone`, `location`, `summary`, and `needs_review`). Saving updates PostgreSQL immediately via Drizzle (with optimistic UI feedback) and triggers a background re-embedding via `after()` so semantic search reflects the edits.

**Why this priority**: Enforces Human-in-the-Loop control (Constitution Principle VI) and lets HR resolve `needs_review` items cleanly.

**Independent Test**: Edit a `needs_review` document to set `seniority_level = "Senior"`, `experience_years = 7`, add skill `"Rust"`, and uncheck `needs_review`; confirm UI updates immediately, Drizzle row updates synchronously, `processing_status` transitions from `needs_review` to `completed`, and `summary_embedding` is regenerated asynchronously so searching `"Rust"` ranks this candidate at the top.

**Acceptance Scenarios**:

1. **Given** an HR user edits tags/fields in the Edit Classification drawer and clicks **Save**, **When** `PATCH /api/documents/[id]` runs, **Then** validated fields persist immediately via Drizzle, `updated_at` refreshes, UI updates optimistically, and `after()` regenerates `summary_embedding` via `embedText()`.
2. **Given** a document is flagged `needs_review = true` (`processing_status = 'needs_review'`), **When** an HR user reviews/edits the fields and marks it reviewed (`needs_review = false`), **Then** `processing_status` transitions to `'completed'` and the `needs_review` badge clears immediately.
3. **Given** the `PATCH` request fails (network or validation error), **When** the error returns, **Then** optimistic UI changes roll back cleanly and an inline error message is displayed.

---

### User Story 3 - Permanent Deletion with Explicit Confirmation Modal (Priority: P1)

An HR user clicks **Delete** (from `/cv/[id]` or a Dashboard row/card), sees the Delete Confirmation modal matching `5 · Upload & delete states-html/States.dc.html` warning that deletion is permanent, and upon confirming, the server permanently deletes the original file from private storage via `storage.deleteFile()` and deletes the `documents` row via Drizzle.

**Why this priority**: Required for candidate privacy/GDPR hygiene and library maintenance (FR-09).

**Independent Test**: Confirm deletion of a CV; verify `DELETE /api/documents/[id]` removes the object from private Supabase Storage AND removes the row from PostgreSQL, updates the Dashboard list immediately, and redirects to `/dashboard` if deleted from `/cv/[id]`.

**Acceptance Scenarios**:

1. **Given** an HR user clicks **Delete** on a CV, **When** the confirmation modal opens, **Then** focus is trapped inside the modal, the candidate/file name is displayed, and the copy clearly warns that deletion is permanent and removes the original file.
2. **Given** the user clicks **Cancel** or presses `Escape`, **When** dismissed, **Then** no storage or database mutation occurs.
3. **Given** the user confirms deletion, **When** `DELETE /api/documents/[id]` executes, **Then** `storage.deleteFile(doc.storageKey)` deletes the binary from private storage and Drizzle deletes the row from `documents`, returning `200 OK`.

---

### Edge Cases

- What happens if a signed URL expires while an HR user has `/cv/[id]` open for longer than 5 minutes? Provide a one-click "Refresh preview" action (or auto-request a fresh signed URL on `GET /api/documents/[id]/preview`) without forcing a full page reload.
- What happens if `storage.deleteFile()` reports the object is already missing (`404`) during permanent deletion? Treat storage removal as idempotent and still delete the PostgreSQL row so orphaned DB records can always be cleaned up.
- What happens if an HR user submits negative or non-integer `experience_years` or an invalid `seniority_level`? Zod validation on both client and server rejects the payload with `400 Bad Request` and inline field errors.
- What happens if an HR user visits `/cv/[non-existent-uuid]`? Return a clean 404 state with a **Back to library** button.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `/cv/[id]` MUST implement the split-screen full-screen view from `4 · CV full-screen view-html/CVView.dc.html`: 64px top bar (`Back to library`, Previous/Next CV navigation, index counter, Close), left candidate profile sidebar (avatar, name/filename fallback, title, inline `review_reasons` callout when `needs_review` is true, Download CV + Edit Tags + Delete actions, 2x2 facts grid: Specialization, Seniority, Experience, Uploaded + source, Skills Found + confidence %, Contact info), and right inline document viewer pane.
- **FR-002**: `GET /api/documents/[id]/preview` (protected by `requireHrUser()`) MUST return format-appropriate preview data: a short-lived signed URL (`<= 300s` TTL) via `storage.getSignedPreviewUrl()` for `.pdf`, sanitized HTML rendered via `mammoth` for `.docx`, or extracted text via `word-extractor` for `.doc`, plus a short-lived signed download URL via `storage.getSignedDownloadUrl()` for the original file across all formats.
- **FR-003**: HTML rendered from `.docx` files MUST be sanitized (e.g., `sanitize-html` / `DOMPurify`) before rendering in the browser to prevent XSS from maliciously crafted Word documents.
- **FR-004**: `PATCH /api/documents/[id]` (protected by `requireHrUser()`) MUST validate edits with Zod, update PostgreSQL via Drizzle immediately, append modified field names into `edited_fields` (so future re-processing never overwrites manual HR edits), sync `processing_status` (`'completed'` and empty `review_reasons` when `needs_review` is cleared on a `'needs_review'` doc), and trigger background re-embedding via Next.js `after()` + `embedText()` from the persisted SQL columns.
- **FR-005**: The Edit Tags & Metadata drawer/modal MUST support adding/removing chip tags for `job_categories`, `skills`, and `languages`, selecting `seniority_level` from the strict enum (`Intern`, `Junior`, `Mid Level`, `Senior`, `Lead`, or `None`), editing `experience_years`, `candidate_name`, `current_title`, `candidate_email`, `candidate_phone`, `location`, `summary`, and toggling `needs_review`, with keyboard navigation and focus trapping.
- **FR-006**: `DELETE /api/documents/[id]` (protected by `requireHrUser()`) MUST delete `storage_key` via `storage.deleteFile()` and permanently delete the row from `public.documents` via Drizzle.
- **FR-007**: Delete Confirmation modal MUST match the visual styling of `5 · Upload & delete states-html/States.dc.html` with explicit permanent-deletion warning, focus trap, and loading/disabled state during deletion.
- **FR-008**: `/cv/[id]` MUST provide a route-level `app/cv/[id]/loading.tsx` split-screen skeleton (sidebar avatar, 2x2 facts grid, skill pills, contact lines + right document toolbar and paper canvas) and an inline document-viewer skeleton while signed PDF URLs or DOCX/DOC preview payloads load, using theme-aware `--s3` tokens with `aria-busy="true"` and `prefers-reduced-motion` support.

### Key Entities

- **`documents`**: Read, updated (`PATCH`), and permanently deleted (`DELETE`) by `id` via Drizzle ORM.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `.pdf`, `.docx`, and `.doc` files all preview inline on `/cv/[id]` without requiring external conversion services or public storage URLs.
- **SC-002**: Manual tag edits reflect in the UI in under 100 ms (optimistic update) and become searchable via semantic search within 5 seconds via `after()` re-embedding.
- **SC-003**: Permanent deletion removes both the private storage object and the PostgreSQL row with zero orphaned records, and all modals/drawers pass keyboard-only navigation and focus-trap checks.

## Assumptions

- DOCX HTML preview uses `mammoth` server-side + strict HTML sanitization so zero untrusted markup or scripts execute in HR users' browsers.
- Signed URLs expire after 5 minutes (`300` seconds) to minimize PII exposure if a URL is copied.
