# Implementation Plan: Unified 5D VR Footer & Global Ambient Rose Spotlight

**Branch**: `007-ui-enhancements` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/007-ui-enhancements/spec.md`

## Summary

Replace the Careers-only footer with a single unified `POWERED BY [5D VR] · {year} ↗` pill footer mounted globally in `src/app/layout.tsx` (opening `https://5d-vr.com` in a new tab), and add a global subtle ~480px rose ambient cursor spotlight (`src/components/ambient-cursor-blob.tsx`) positioned strictly behind page surfaces with GPU `translate3d` easing, idle loop pausing, dark/light contrast calibration, and `prefers-reduced-motion` / fine-pointer guards.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Next.js 15 App Router, React 19, Tailwind CSS
**Primary Dependencies**: `next/image`, `lucide-react` (`ArrowUpRight`), existing CSS tokens (`--bg`, `--s`, `--b`, `--t`, `--t3`, `--br`, `--btn`)
**Testing**: TypeScript (`tsc --noEmit`), ESLint (`npm run lint`), Vitest (`npx vitest run`), production build (`npm run build`), plus Dark/Light visual inspection across `/`, `/login`, `/dashboard`, and `/cv/[id]`
**Target Platform**: Desktop browsers (cursor glow auto-disabled on coarse touch pointers) + mobile/tablet responsive footer
**Performance Goals**: Zero idle `requestAnimationFrame` work when cursor stops; zero layout shift or horizontal overflow from global backdrop (`overflow-hidden` on fixed wrapper)
**Constraints**: Respect `prefers-reduced-motion: reduce`; `pointer-events: none` + `aria-hidden="true"` on cursor backdrop; never obscure readable content

## Constitution Check

- [x] **I–VII:** Zero impact on database portability, storage isolation, auth, ingestion, or hybrid search.
- [x] **VIII. Skeleton Loading & Accessibility:** Honors `prefers-reduced-motion: reduce`, maintains WCAG AA contrast across Dark and Light themes, and keeps interactive controls accessible via keyboard with clear `:focus-visible` states.

## Project Structure

```text
src/
├── app/
│   ├── layout.tsx                        # Mount <AmbientCursorBlob /> + wrap children + mount <SiteFooter />
│   ├── globals.css                       # Add .ambient-cursor-blob styles & reduced-motion guard
│   ├── page.tsx                          # Remove Careers-only footer; align header geometry & flex-1 height
│   ├── login/page.tsx                    # Align flex-1 height cleanly with global footer
│   └── (hr)/layout.tsx                   # Align flex-1 height cleanly with global footer
└── components/
    ├── hr-header.tsx                     # Match Careers h-16, px-6 lg:px-8, backdrop & CSS-switched logo lockup
    ├── site-footer.tsx                   # Unified global "POWERED BY [5D VR] · {year} ↗" pill footer
    └── ambient-cursor-blob.tsx           # Smooth rose ambient spotlight behind content (auto-pauses when idle)
```

## Complexity Tracking

No constitutional violations. Uses standard GPU-composited `transform: translate3d(...)` and CSS custom properties with zero extra dependencies.
