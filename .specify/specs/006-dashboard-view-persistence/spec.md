# Feature Specification: Cookie-Backed Dashboard View Persistence & Zero-CLS Skeletons

**Feature Branch**: `006-dashboard-view-persistence`

**Created**: 2026-12-14

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, `.specify/specs/003-dashboard-hybrid-search/spec.md`, and UX feedback showing `/dashboard` loading skeletons always defaulting to List View even when Card View was saved.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dashboard Skeleton Matches Saved List or Card View (Priority: P1)

When an authenticated HR user toggles between **List View** and **Card View** on `/dashboard`, the preference persists across hard reloads and client-side route transitions (`/cv/[id]` → **Back to library**), and both the route-level `loading.tsx` skeleton and SSR initial render display the matching Card or List layout immediately.

**Why this priority**: Constitution Principle VIII guarantees zero-CLS layout skeletons matching rendered dimensions; rendering a List skeleton or SSR List table before hydrating into Card View creates visual layout jumps.

**Independent Test**: Toggle to Card View on `/dashboard`, hard reload `/dashboard`, and navigate to `/cv/[id]` then back to `/dashboard`; verify the loading skeleton renders the 3-column Card skeleton and the rendered page stays in Card View with zero List-to-Card flash.

**Acceptance Scenarios**:

1. **Given** an HR user switches to **Card View** on `/dashboard`, **When** they reload `/dashboard` or navigate back from `/cv/[id]`, **Then** `loading.tsx` streams `<CardViewSkeleton />` immediately.
2. **Given** an HR user switches to **List View** on `/dashboard`, **When** they reload `/dashboard` or navigate back, **Then** `loading.tsx` streams `<ListViewSkeleton />` immediately.
3. **Given** an existing HR user whose preference was previously stored only in `localStorage` (`hr-director-dashboard-view`), **When** `/dashboard` mounts without the cookie yet, **Then** the client reads `localStorage`, syncs the cookie automatically, and persists it for future reloads.

---

### Edge Cases

- What happens when a user has no `hr-director-dashboard-view` cookie or an unrecognized cookie value (e.g., `grid` or empty string)? `parseDashboardViewMode()` safely defaults to `'list'`.
- What happens if Next.js serves a cached loading boundary during client navigation after the user toggled views in the same session? `DashboardPageSkeleton` reads `document.cookie` synchronously inside a layout effect before paint so it stays aligned with the current cookie without hydration mismatches.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/lib/dashboard-view.ts` MUST define `DASHBOARD_VIEW_COOKIE = 'hr-director-dashboard-view'`, `DashboardViewMode` (`'list' | 'card'`), `parseDashboardViewMode()`, `readDashboardViewCookieFromString()`, and `buildDashboardViewCookieString()` (`Path=/; Max-Age=31536000; SameSite=Lax`).
- **FR-002**: `src/app/(hr)/dashboard/loading.tsx` MUST read `DASHBOARD_VIEW_COOKIE` via Next.js `cookies()` and pass the resolved mode to `<DashboardPageSkeleton viewMode={viewMode} />`.
- **FR-003**: `src/app/(hr)/dashboard/page.tsx` MUST read `DASHBOARD_VIEW_COOKIE` via `cookies()` and pass `initialViewMode` to `<DashboardClient />` so SSR matches the user's saved view with zero post-hydration layout jump.
- **FR-004**: `DashboardClient` MUST update both `document.cookie` and `window.localStorage` whenever the user switches views, and migrate any legacy `localStorage`-only preference into the cookie on first load.

### Key Entities

- None (client/browser cookie UI preference only; zero database changes).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero List-to-Card skeleton or post-hydration flash when reloading or revisiting `/dashboard` in Card View.
- **SC-002**: Zero TypeScript, ESLint, unit test, or Next.js build regressions.
