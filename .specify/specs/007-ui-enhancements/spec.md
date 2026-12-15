# Feature Specification: Unified 5D VR Footer & Global Ambient Rose Spotlight

**Feature Branch**: `007-ui-enhancements`

**Created**: 2026-12-15

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, `/grill-me` design answers, the user's `POWERED BY [5D VR] ↗` footer reference, and the rose gradient brand accent (`#D9124F` / `#FF4D89`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Unified Global "Powered by 5D VR" Pill Footer Across All Pages (Priority: P1)

Every visitor and authenticated HR user on any page (`/`, `/login`, `/dashboard`, `/cv/[id]`, and 404/error pages) sees a single unified global footer featuring a centered bordered pill button displaying `POWERED BY`, the theme-aware 5D VR logo mark, the dynamic current year (`2026`+), and an external-link indicator (`↗`), opening `https://5d-vr.com` in a new tab—replacing the old Careers-only two-line text footer.

**Why this priority**: Establishes consistent 5D VR brand attribution across both the public Careers portal and internal HR Director workspace without cluttering the viewport.

**Independent Test**: Visit `/`, `/login`, `/dashboard`, `/cv/[id]`, and a 404 page in both Dark and Light themes; confirm the old Careers-only footer (`© 2026 5D VR · Future Reality` / `Private candidate intake portal`) is gone, the `POWERED BY [5D VR] · 2026 ↗` pill renders cleanly on every route, and clicking it opens `https://5d-vr.com` in a new tab.

**Acceptance Scenarios**:

1. **Given** any route in the application, **When** the page renders in Dark or Light mode, **Then** the global footer renders a compact bordered pill link containing uppercase tracking text `POWERED BY`, the theme-appropriate 5D VR mark (`/brand/logo-dark.png` / `/brand/logo-light.png`), the dynamic current year (`new Date().getFullYear()`), and an external arrow (`↗`).
2. **Given** a user clicks the footer pill, **When** triggered via mouse or keyboard (`Enter`), **Then** `https://5d-vr.com` opens in a new browser tab with `rel="noopener noreferrer"`.
3. **Given** a user visits `/`, **When** scrolling to the bottom of the Careers page, **Then** the legacy `Private candidate intake portal` footer no longer appears.

---

### User Story 2 - Subtle Global Ambient Rose Cursor Spotlight Behind Page Content (Priority: P1)

Desktop users across all pages experience a subtle, GPU-accelerated ambient rose radial glow (`#D9124F` / `#FF4D89`, matching the `.careers-title-accent` rose gradient) that smoothly eases toward the cursor behind page surfaces without ever obscuring text, cards, tables, modals, or white CV paper previews.

**Why this priority**: Adds cohesive tactile polish matching the 5D Talent visual identity while keeping high-density HR data tables and PDF/DOCX previews calm and legible.

**Independent Test**: Move the pointer across `/`, `/login`, `/dashboard`, and `/cv/[id]` in both Dark and Light modes; confirm smooth trailing motion behind UI cards/headers, crisp text contrast, zero click interception (`pointer-events: none`), zero scrollbars/CLS, and automatic deactivation when `prefers-reduced-motion: reduce` or coarse touch pointer is active.

**Acceptance Scenarios**:

1. **Given** a desktop browser with a fine pointer and standard motion preferences, **When** moving the mouse anywhere on the page, **Then** a soft ~480px rose spotlight glow smoothly tracks the cursor behind interactive surfaces (`z-0` backdrop below `z-10` content).
2. **Given** the user stops moving the mouse or leaves the viewport, **When** the easing delta settles below threshold (or `pointerleave` fires), **Then** the `requestAnimationFrame` loop pauses cleanly so zero idle CPU/battery is consumed.
3. **Given** a touch device (`(pointer: coarse)`) or a user with `prefers-reduced-motion: reduce`, **When** visiting any route, **Then** the animated cursor spotlight does not run or render.

### User Story 3 - Consistent Top Header Geometry & Brand Lockup Across Careers and HR Pages (Priority: P1)

When an authenticated HR user navigates between the public Careers page (`/`) and the HR workspace (`/dashboard`, `/cv/[id]`), the top bar height (`64px` / `h-16`), horizontal padding (`px-6 lg:px-8`), 34×34 theme-switched logo mark, divider, typography scale, and right-side control spacing (`gap-3`) remain pixel-identical so the header never shifts horizontally or vertically across routes.

**Why this priority**: Eliminates the horizontal/vertical header jump caused by Careers using `lg:px-12` + `py-4` while HR pages used `lg:px-8` + `h-16`, and eliminates client theme-hydration logo flicker on `HrHeader`.

**Independent Test**: Click between `CV Library` and `Careers page` in the top header on a desktop viewport; confirm zero logo position shift, zero header height jump, and identical brand mark crispness across Dark and Light modes.

---

### Edge Cases

- What happens when hovering over interactive elements, modals (`EditTagsDrawer`, `DeleteConfirmModal`), or PDF `<iframe>` previews? Because the spotlight wrapper uses `pointer-events: none` and sits behind the page wrapper (`z-0` vs `z-10`), clicks, text selection, and scrolling are never intercepted.
- What happens in Light mode where `#FF4D89` glow is more noticeable on `#F5F5F7`? Calibrated separate opacity levels (`~0.16` dark / `~0.10` light) keep the glow crisp and subtle in both themes without washing out secondary text.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/components/site-footer.tsx` MUST render an accessible external link (`href="https://5d-vr.com"`, `target="_blank"`, `rel="noopener noreferrer"`) styled as a compact bordered pill matching the reference screenshot (`POWERED BY`, theme-aware 5D VR mark, dynamic current year inside the pill, and `↗` arrow).
- **FR-002**: `src/app/page.tsx` MUST remove the legacy Careers-only `<footer>` block.
- **FR-003**: `src/app/layout.tsx` MUST render `<SiteFooter />` globally at the bottom of the root flex layout across all pages, and mount `<AmbientCursorBlob />` globally behind the content layer.
- **FR-004**: `src/components/ambient-cursor-blob.tsx` MUST use GPU-composited `transform: translate3d(...)`, self-pause its `requestAnimationFrame` loop when idle, enforce `pointer-events: none` and `aria-hidden="true"`, and disable itself on touch-only devices and when `prefers-reduced-motion: reduce` is enabled.
- **FR-005**: `src/app/page.tsx` and `src/components/hr-header.tsx` MUST share identical header geometry (`sticky top-0 z-30 h-16 px-6 lg:px-8 bg-[var(--s)]/85 backdrop-blur-md`), identical 34×34 CSS-switched `.brand-mark-dark`/`.brand-mark-light` logo lockup, matching brand typography (`15px` title / `11px` uppercase subtitle), and identical right-side control spacing (`gap-3`).

### Key Entities

- None (pure presentational layout & CSS/animation components; zero database or API changes).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every route renders a single consistent `POWERED BY [5D VR] · {year} ↗` footer pill linking to `https://5d-vr.com` in a new tab.
- **SC-002**: Ambient rose cursor glow renders behind content at 60fps when moving the pointer, consumes 0% idle animation work once settled, and respects `prefers-reduced-motion: reduce` + WCAG AA contrast in Dark and Light modes.
- **SC-003**: `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build` pass with zero errors.
