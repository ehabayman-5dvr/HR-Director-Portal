---
description: "Atomic task list for 003-dashboard-hybrid-search"
---

# Tasks: CV Library Dashboard & Zero-LLM Hybrid Search

**Input**: Design documents from `.specify/specs/003-dashboard-hybrid-search/`
**Prerequisites**: `001-auth-and-shell` and `002-upload-and-ai-pipeline` complete, `plan.md`, `spec.md`

## Phase 1: Setup & Dependencies

- [ ] T001 Install Radix UI popover/select primitives (`@radix-ui/react-popover`, `@radix-ui/react-select`) if not already installed

---

## Phase 2: Foundational Search Engine & API

- [x] T002 Implement `src/lib/search.ts` with Zod-validated `parseDocumentSearchParams()`, `searchDocuments()` (Mode A pure Drizzle SQL vs Mode B `embedText()` + `isNotNull(summaryEmbedding)` + `asc(cosineDistance(...))`, total count, sort options), `getDashboardStats()` (`totalCount`, `newTodayCount`, `needsReviewCount`), and `getFilterFacets()` (distinct `job_categories` and top `skills` via Drizzle SQL)
- [x] T003 [P] Write unit tests in `tests/unit/search.test.ts` verifying param parsing, whitespace-only query stays in Mode A (0 `embedText` calls), Mode B calls `embedText` once (0 LLM calls), filter combinations, and pagination offset clamping
- [x] T004 Implement `src/app/api/documents/route.ts` (`GET /api/documents`) guarded by `requireHrUser()`, returning `{ items, total, page, limit, stats, facets, searchWarning? }` (with graceful fallback / inline warning if `embedText()` transiently fails)

**Checkpoint**: Hybrid search API and Drizzle query layer are tested and ready for UI integration.

---

## Phase 3: User Story 1 & User Story 4 — Dashboard Shell, Skeletons, List/Card Views & Live Polling (Priority: P1/P2)

**Goal**: Authenticated HR users land on `/dashboard`, see instant zero-CLS skeletons on navigation, view all CVs newest-first in List or Card view, and see `processing` rows update automatically via 3-second polling.

**Independent Test**: Load `/dashboard`, verify SSR initial rows, toggle List <-> Card view, verify `processing` row transitions automatically without refresh, and verify `failed` row exposes a working **Retry** button.

- [ ] T005 [P] [US1] Build `src/components/dashboard/dashboard-skeletons.tsx` (`ListViewSkeleton`, `CardViewSkeleton`, `DashboardPageSkeleton`) matching exact grid column proportions with `--s3` theme-aware shimmer, `aria-busy="true"`, `sr-only` label, and `prefers-reduced-motion` support
- [ ] T006 [P] [US1] Build `src/app/(hr)/dashboard/loading.tsx` rendering `<DashboardPageSkeleton />` for zero-CLS App Router streaming
- [ ] T007 [P] [US1] Build `src/components/dashboard/status-badge.tsx` implementing seniority pills (`Intern`, `Junior`, `Mid Level`, `Senior`, `Lead`, `Not detected` dashed amber pill) and status indicators (`processing`, `needs_review` with `review_reasons` tooltip/chips, `failed` with inline Retry action)
- [ ] T008 [US1] Build `src/components/dashboard/document-list-view.tsx` matching `3 · Dashboard — CV library-html/Dashboard.dc.html` (Candidate avatar + `candidate_name ?? file_name` + `current_title`, Specialization dot + category + `+N`, Seniority pill, Experience + progress bar, Uploaded relative + date, Status, and Actions: Open CV, Edit Tags, Download, Delete, Retry)
- [ ] T009 [P] [US1] Build `src/components/dashboard/document-card-view.tsx` rendering compact scan cards with candidate/file name, file type badge, top category/seniority/experience badges, status/`review_reasons`, upload date, and quick actions
- [ ] T010 [P] [US1] Build `src/components/dashboard/pagination-bar.tsx` with rows-per-page selector (`10`, `25`, `50`) and page controls

---

## Phase 4: User Story 2 & User Story 3 — Combinable Filters, Semantic Search & Anti-Flash Refetch (Priority: P1)

**Goal**: Combinable SQL filters + active filter chips + semantic search synced with URL params, applying a `150ms` anti-flash threshold on refetches.

**Independent Test**: Apply Specialization + Experience filters and a semantic query, refresh page to verify URL state restoration, clear individual chips and Clear All, and verify fast `< 150ms` refetches dim rows without skeleton flash.

- [ ] T011 [US2] Build `src/components/dashboard/filter-toolbar.tsx` (semantic search input + Specialization, Seniority, Experience Range, Skills, Uploaded Date, and Status filter popovers with active count badges)
- [ ] T012 [P] [US2] Build `src/components/dashboard/active-filter-chips.tsx` (removable filter chips, **Clear all**, `X of Y CVs` count, sort dropdown, and List/Card view toggle)
- [ ] T013 [US2] Build `src/components/dashboard/dashboard-client.tsx` coordinating URL query sync, `150ms` anti-flash refetch state (dim if `< 150ms`, swap to active view's skeleton if slower), automatic 3-second polling ONLY while any visible document is `processing`, distinct empty states ("No CVs uploaded yet" vs "No CVs match your filters/search"), optimistic Retry trigger, and wiring to `<HrUploadModal />`
- [ ] T014 [US1] Build `src/app/(hr)/dashboard/page.tsx` Server Component loading initial documents, stats, and facets via Drizzle and hydrating `<DashboardClient />`

---

## Phase 5: Verification Gate

- [ ] T015 Run `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build` — verify zero errors and confirm zero LLM chat completion calls in `src/lib/search.ts` and `src/app/api/documents/route.ts`
