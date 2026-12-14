---
description: "Atomic task list for 006-dashboard-view-persistence"
---

# Tasks: Cookie-Backed Dashboard View Persistence & Zero-CLS Skeletons

**Input**: Design documents from `.specify/specs/006-dashboard-view-persistence/`
**Prerequisites**: `003-dashboard-hybrid-search` complete, `spec.md`, `plan.md`

## Phase 1: Shared View Cookie Helper

- [x] T001 Implement `src/lib/dashboard-view.ts` (`DASHBOARD_VIEW_COOKIE`, `DashboardViewMode`, `parseDashboardViewMode`, `readDashboardViewCookieFromString`, `buildDashboardViewCookieString`) and re-export `DashboardViewMode` from `src/components/dashboard/active-filter-chips.tsx`

---

## Phase 2: Adaptive Skeleton & Server/Client Wiring

- [x] T002 Update `src/components/dashboard/dashboard-skeletons.tsx` so `DashboardPageSkeleton` accepts `viewMode?: DashboardViewMode` (syncing `document.cookie` cleanly pre-paint) and renders `<CardViewSkeleton />` vs `<ListViewSkeleton />`
- [x] T003 Update `src/app/(hr)/dashboard/loading.tsx`, `src/app/(hr)/dashboard/page.tsx`, and `src/components/dashboard/dashboard-client.tsx` to read `DASHBOARD_VIEW_COOKIE` via `cookies()` for SSR + `loading.tsx`, initialize `viewMode` from `initialViewMode`, and persist view changes to both cookie and `localStorage`

---

## Phase 3: Unit Tests & Verification Gate

- [x] T004 [P] Write unit tests in `tests/unit/dashboard-view.test.ts` verifying `parseDashboardViewMode`, `readDashboardViewCookieFromString`, and `buildDashboardViewCookieString`
- [ ] T005 Run `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` — verify zero errors and confirm Card View reload/navigation renders the Card skeleton cleanly without List flash

**Checkpoint**: Dashboard view preference persists across SSR, `loading.tsx`, and client navigation with zero CLS.
