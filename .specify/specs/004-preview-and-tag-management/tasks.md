---
description: "Atomic task list for 004-preview-and-tag-management"
---

# Tasks: Full-Screen CV Preview, Tag Editing & Permanent Deletion

**Input**: Design documents from `.specify/specs/004-preview-and-tag-management/`
**Prerequisites**: `001`–`003` complete, `plan.md`, `spec.md`

## Phase 1: Setup & Dependencies

- [x] T001 Install `sanitize-html` and `@types/sanitize-html` for strict server-side sanitization of `mammoth` DOCX HTML previews

---

## Phase 2: Foundational Preview & Document Mutation APIs

- [x] T002 Implement `src/lib/preview.ts` (`buildDocumentPreview`) returning: short-lived signed preview URL (`<= 300s`) for `.pdf`, `mammoth.convertToHtml()` + strict `sanitize-html` allowlist for `.docx`, or `word-extractor` text for `.doc`, alongside `storage.getSignedDownloadUrl()` for original file download across all formats
- [x] T003 [P] Write unit tests in `tests/unit/preview-and-mutations.test.ts` verifying DOCX HTML sanitization strips `<script>`, event handlers, and `javascript:` links, verifying `PATCH` payload validation + `edited_fields` deduplicated append + `needs_review` -> `completed` transition, and verifying idempotent storage deletion
- [x] T004 Implement `src/app/api/documents/[id]/preview/route.ts` (`GET`) guarded by `requireHrUser()` returning the format-specific preview payload + `downloadUrl`
- [x] T005 Implement `src/app/api/documents/[id]/route.ts` guarded by `requireHrUser()`:
  - `GET`: fetch single document by UUID (`404` if missing)
  - `PATCH`: Zod-validate edits (`candidate_name`, `current_title`, `job_categories`, `seniority_level`, `experience_years`, `skills`, `languages`, `candidate_email`, `candidate_phone`, `location`, `summary`, `needs_review`), update Postgres via Drizzle, append modified keys into `edited_fields`, sync `processing_status = 'completed'` & clear `review_reasons` when `needs_review` is set to `false`, and schedule `after()` re-embedding via `embedText()` from updated SQL columns
  - `DELETE`: call `storage.deleteFile(doc.storageKey)` (idempotent if already missing) and permanently delete the row from `public.documents` via Drizzle

**Checkpoint**: Preview, edit + background re-embed, and permanent delete APIs are complete and unit-tested.

---

## Phase 3: User Story 1 — Full-Screen Split CV View & Native Preview (Priority: P1)

**Goal**: HR users inspect any `.pdf`, `.docx`, or `.doc` CV inline in the Screen 4 split-screen layout with Prev/Next navigation and zero-CLS skeletons.

**Independent Test**: Open a `.pdf`, `.docx`, and `.doc` on `/cv/[id]`, verify native preview + Download CV work for all three formats, verify Prev/Next navigation, and verify `loading.tsx` + inline preview skeleton render cleanly in Dark and Light modes.

- [x] T006 [P] [US1] Build `src/app/(hr)/cv/[id]/loading.tsx` (zero-CLS split-screen skeleton matching `CVView.dc.html` with `--s3` shimmer, `aria-busy="true"`, `prefers-reduced-motion`) and `src/app/(hr)/cv/[id]/not-found.tsx`
- [x] T007 [P] [US1] Build `src/components/cv/cv-profile-sidebar.tsx` matching `4 · CV full-screen view-html/CVView.dc.html` (avatar, `candidate_name ?? file_name`, `current_title`, inline `review_reasons` callout banner when `needs_review` is true, Download CV + Edit Tags + Delete actions, 2x2 facts grid, Skills Found + confidence %, Contact info)
- [x] T008 [US1] Build `src/components/cv/cv-document-viewer.tsx` fetching `/api/documents/[id]/preview` with an inline document canvas skeleton while loading, rendering inline PDF viewer (`<iframe>`/`<object>` + zoom/open/refresh expired URL), sanitized DOCX HTML inside the white paper canvas, or legacy `.doc` extracted text + download banner
- [x] T009 [US1] Build `src/components/cv/cv-detail-client.tsx` and `src/app/(hr)/cv/[id]/page.tsx` (fetching document + adjacent Prev/Next IDs + index/total via Drizzle) with keyboard shortcuts (`ArrowUp`/`ArrowDown` or `j`/`k` for Prev/Next, `Escape` back to library)

---

## Phase 4: User Story 2 & User Story 3 — Optimistic Tag Editor Drawer & Permanent Delete Modal (Priority: P1)

**Goal**: HR users edit any candidate tag/field with instant optimistic UI + background re-embedding, and permanently delete CVs via an accessible confirmation modal (wired into both `/cv/[id]` and `/dashboard`).

**Independent Test**: Edit tags on a `needs_review` CV (confirm optimistic update, rollback on forced error, `edited_fields` recorded, semantic search finds new skill within seconds); delete a CV via confirmation modal (confirm both storage object and DB row are removed).

- [x] T010 [US2] Build `src/components/cv/edit-tags-drawer.tsx` (accessible Radix Dialog slide-over with focus trap, chip add/remove inputs for `job_categories`, `skills`, `languages`, `seniority_level` enum select, `experience_years` integer input, contact/identity inputs, `summary` textarea, `needs_review` toggle, inline Zod errors, and optimistic save + rollback)
- [x] T011 [P] [US3] Build `src/components/cv/delete-confirm-modal.tsx` matching `5 · Upload & delete states-html/States.dc.html` with permanent-deletion warning, focus trap, Escape dismiss, and loading/disabled confirm state
- [x] T012 [US2] Wire `<EditTagsDrawer />`, `<DeleteConfirmModal />`, and direct original-file download (`GET /api/documents/[id]/preview` -> `downloadUrl`) into both `src/components/cv/cv-detail-client.tsx` and `src/components/dashboard/dashboard-client.tsx`

---

## Phase 5: End-to-End Verification Gate

- [ ] T013 Run `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build` — verify zero TypeScript/lint/test/build errors and verify full constitutional compliance across all 4 feature slices
