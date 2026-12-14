# Implementation Plan: Cookie-Backed Dashboard View Persistence & Zero-CLS Skeletons

**Branch**: `006-dashboard-view-persistence` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/006-dashboard-view-persistence/spec.md`

## Summary

Persist the HR user's Dashboard List/Card preference in a first-party cookie (`hr-director-dashboard-view`) alongside `localStorage` so Server Components (`src/app/(hr)/dashboard/loading.tsx` and `src/app/(hr)/dashboard/page.tsx`) can read the saved view server-side via `cookies()`. Pair that with a client-side `useLayoutEffect` cookie check inside `<DashboardPageSkeleton />` so cached client transitions stay synced and true zero-CLS rendering holds across both List and Card views.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 15 App Router, React 19
**Primary Dependencies**: `next/headers` (`cookies()`), Vitest
**Storage**: Browser cookie (`hr-director-dashboard-view`, `Path=/; Max-Age=31536000; SameSite=Lax`) mirrored to `localStorage`
**Testing**: Vitest unit tests in `tests/unit/dashboard-view.test.ts`
**Target Platform**: Vercel Serverless + modern desktop/tablet browsers
**Performance Goals**: Zero post-hydration CLS / view flash when loading `/dashboard` in Card View
**Constraints**: Zero database schema changes; zero SSR hydration mismatches

## Constitution Check

- [x] **I. Strict Database Portability:** No database schema or query impact.
- [x] **VIII. Skeleton Loading & Accessibility:** Ensures `loading.tsx` and SSR match the active view (`<ListViewSkeleton />` vs `<CardViewSkeleton />`) with `aria-busy="true"` and `prefers-reduced-motion` support.

## Project Structure

```text
src/
├── lib/
│   └── dashboard-view.ts                    # Shared cookie name, parser, serializer (server + client safe)
├── components/
│   └── dashboard/
│       ├── active-filter-chips.tsx          # Re-export DashboardViewMode from src/lib/dashboard-view.ts
│       ├── dashboard-skeletons.tsx          # Adaptive DashboardPageSkeleton({ viewMode })
│       └── dashboard-client.tsx             # Accept initialViewMode; sync cookie + localStorage on toggle
└── app/
    └── (hr)/
        └── dashboard/
            ├── loading.tsx                  # Read cookie via cookies() -> <DashboardPageSkeleton viewMode={...} />
            └── page.tsx                     # Read cookie via cookies() -> <DashboardClient initialViewMode={...} />
tests/
└── unit/
    └── dashboard-view.test.ts               # Unit tests for cookie parsing & formatting
```

## Complexity Tracking

No constitutional violations. Entire change relies on standard first-party cookie persistence and built-in Next.js `cookies()`.
