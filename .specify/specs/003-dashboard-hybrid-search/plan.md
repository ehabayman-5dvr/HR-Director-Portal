# Implementation Plan: CV Library Dashboard & Zero-LLM Hybrid Search

**Branch**: `003-dashboard-hybrid-search` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/003-dashboard-hybrid-search/spec.md`

## Summary

Implement the authenticated `/dashboard` CV Library (Screen 3 visual blueprint) with Server Component initial data hydration, zero-CLS route-level `loading.tsx` skeletons, a `150ms` anti-flash threshold on in-page filter/search refetches, combinable Drizzle SQL filters (Specialization, Seniority, Experience Range, Skills, Upload Date, Status) + active filter chips + URL sync, zero-LLM hybrid semantic search (`embedText()` + Drizzle `cosineDistance` on `summary_embedding`), List View & Card View toggle, `review_reasons` surfacing on flagged CVs (while keeping them visible and searchable), and automatic 3-second polling while any visible document is `processing`.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS
**Primary Dependencies**: Next.js App Router, React 19, Tailwind CSS, Radix UI (`@radix-ui/react-popover`, `@radix-ui/react-select`), `drizzle-orm` (`and`, `arrayOverlaps`, `inArray`, `gte`, `lte`, `eq`, `isNotNull`, `asc`, `desc`, `cosineDistance`, `sql`), `lucide-react`, `zod`
**Storage**: PostgreSQL (`documents` table with GIN, B-tree, and HNSW `vector_cosine_ops` indexes)
**Testing**: Vitest unit tests for query-param parsing & `src/lib/search.ts` filter predicate composition (Mode A pure SQL vs Mode B hybrid vector query, pagination reset, whitespace query handling)
**Target Platform**: Vercel Serverless + responsive desktop/tablet browsers
**Performance Goals**: Mode A pure SQL browsing `< 150ms` with 0 AI calls; Mode B semantic search = 1 embedding call + 0 LLM calls; CLS = 0 during route & filter transitions
**Constraints**: All `/api/documents` calls guarded by `requireHrUser()`; flagged (`needs_review`) CVs remain visible & searchable; zero LLM calls at search time

## Constitution Check

- [x] **I. PostgreSQL & Drizzle Portability:** All queries and filter-option aggregations run exclusively via `drizzle-orm`.
- [x] **V & VI. Zero-LLM Hybrid Search & Review Visibility:** Pure SQL for Mode A; single `embedText()` + `cosineDistance` for Mode B; `needs_review` CVs remain visible and surface `review_reasons`.
- [x] **VII. Polling & Failure Recovery:** Automatic 3-second polling only when `documents.some(d => d.processingStatus === 'processing')`; inline Retry button on `failed` rows.
- [x] **VIII. Skeleton Loading & Web Standards:** `app/(hr)/dashboard/loading.tsx` + `150ms` anti-flash threshold + theme-aware `--s3` skeletons with `aria-busy="true"` and `prefers-reduced-motion`.

## Project Structure

### Source Code (additions for this feature)

```text
src/
├── app/
│   ├── (hr)/
│   │   └── dashboard/
│   │       ├── page.tsx                       # Server Component: initial Drizzle fetch, stats, filter facets
│   │       └── loading.tsx                    # Zero-CLS route skeleton (stats + toolbar + 10-row table skeleton)
│   └── api/
│       └── documents/
│           └── route.ts                       # GET /api/documents (Mode A pure SQL / Mode B hybrid pgvector + stats)
├── components/
│   └── dashboard/
│       ├── dashboard-client.tsx               # Interactive shell: URL sync, 150ms anti-flash fetch, 3s polling, modal triggers
│       ├── filter-toolbar.tsx                 # Semantic search input + Specialization/Seniority/Experience/Skills/Date/Status popovers
│       ├── active-filter-chips.tsx            # Removable filter chips + Clear all + result count + sort + List/Card toggle
│       ├── document-list-view.tsx             # Compact table matching Dashboard.dc.html (fallback to file_name, review_reasons tooltip)
│       ├── document-card-view.tsx             # Responsive visual scan cards
│       ├── dashboard-skeletons.tsx            # Geometry-matched ListViewSkeleton & CardViewSkeleton (--s3, aria-busy)
│       ├── pagination-bar.tsx                 # Rows-per-page (10/25/50) + page buttons
│       └── status-badge.tsx                   # Processing / Needs Review (+ reasons) / Failed (+ Retry) / Seniority pills
└── lib/
    └── search.ts                              # parseSearchParams(), searchDocuments(), getDashboardStats(), getFilterFacets()
```

## Complexity Tracking

No constitutional violations. Single Drizzle query builder handles both pure SQL browsing and hybrid semantic ranking.
