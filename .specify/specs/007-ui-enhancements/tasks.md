---
description: "Atomic task list for 007-ui-enhancements"
---

# Tasks: Unified 5D VR Footer & Global Ambient Rose Spotlight

**Input**: Design documents from `.specify/specs/007-ui-enhancements/`
**Prerequisites**: `001`–`006` complete, `spec.md`, `plan.md`

## Phase 1: Global Footer & Ambient Cursor Spotlight Components

- [x] T001 [P] Build `src/components/site-footer.tsx` rendering the centered bordered pill button (`POWERED BY`, theme-aware `/brand/logo-dark.png` & `/brand/logo-light.png`, dynamic `new Date().getFullYear()` inside the pill, and `↗` arrow) linking to `https://5d-vr.com` in a new tab
- [x] T002 [P] Build `src/components/ambient-cursor-blob.tsx` (`'use client'`, `pointer-events-none`, `aria-hidden="true"`, smooth GPU `translate3d` easing with automatic idle pause, `(pointer: fine)` and `prefers-reduced-motion: reduce` guards) and add `.ambient-cursor-blob` styles to `src/app/globals.css`

---

## Phase 2: Global Layout Integration & Legacy Footer Removal

- [x] T003 Wire `<AmbientCursorBlob />` and `<SiteFooter />` into `src/app/layout.tsx`, remove the legacy Careers-only `<footer>` from `src/app/page.tsx`, and adjust full-height flex containers in `src/app/page.tsx`, `src/app/login/page.tsx`, and `src/app/(hr)/layout.tsx` so the footer anchors cleanly across all routes
- [x] T004 Align Careers header (`src/app/page.tsx`) and HR header (`src/components/hr-header.tsx`) to identical `h-16 px-6 lg:px-8` geometry, backdrop surface, `gap-3` right controls, and zero-flash CSS-switched 34×34 brand lockups

---

## Phase 3: Verification Gate

- [x] T005 Run `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build`, and visually verify the unified footer pill, consistent header alignment, and subtle rose spotlight across `/`, `/login`, `/dashboard`, and `/cv/[id]` in both Dark and Light modes

**Checkpoint**: Unified 5D VR footer and ambient rose spotlight are verified across all routes and themes.
