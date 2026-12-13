---
description: "Atomic task list for 001-auth-and-shell"
---

# Tasks: Auth, Database Foundation & Application Shell

**Input**: Design documents from `.specify/specs/001-auth-and-shell/`
**Prerequisites**: `plan.md`, `spec.md`, `.specify/memory/constitution.md`

## Phase 1: Setup (Project & Tooling Initialization)

- [x] T001 Initialize Next.js (App Router, TypeScript strict, Tailwind CSS, ESLint, `src/` dir) in repository root without overwriting `SPEC.md` or `.specify/`
- [x] T002 Install core dependencies (`drizzle-orm`, `postgres`, `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `lucide-react`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-slot`, `clsx`, `tailwind-merge`) and dev dependencies (`drizzle-kit`, `vitest`, `tsx`)
- [x] T003 [P] Copy 5DVR logo assets from `Resources/Frontend-Code-References/1 · Careers — upload CV-html/assets/` into `public/brand/logo-dark.png` and `public/brand/logo-light.png`
- [x] T004 [P] Create `.env.example` documenting `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, `OPENAI_EXTRACTION_MODEL`, `OPENAI_EMBEDDING_MODEL`, `PUBLIC_UPLOAD_RATE_LIMIT_MAX`, `PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES`, `RATE_LIMIT_SALT`, and `SEED_ALLOWED_EMAILS`
- [x] T005 [P] Configure `vitest.config.ts` and `drizzle.config.ts` (pointing `drizzle-kit` to `src/db/schema.ts` and `DIRECT_URL`)

---

## Phase 2: Foundational (Database Schema, Migrations & Theme Tokens)

- [x] T006 Implement `src/db/schema.ts` defining `allowedUsers`, `publicUploadRateLimits`, and `documents` (including `candidateName`, `currentTitle`, `candidateEmail`, `candidatePhone`, `education`, `location`, `source`, `reviewReasons`, `editedFields`, `summaryEmbedding` 1536-dim vector, and all GIN/B-tree/HNSW indexes)
- [x] T007 Implement `src/db/index.ts` exporting the singleton Drizzle `db` instance using `postgres(process.env.DATABASE_URL!, { prepare: false })`
- [x] T008 Generate initial Drizzle migration in `src/db/migrations/` and ensure `CREATE EXTENSION IF NOT EXISTS vector;` is at the top of the initial SQL migration
- [x] T009 [P] Implement idempotent `src/db/seed.ts` to normalize and upsert `SEED_ALLOWED_EMAILS` into `public.allowed_users`
- [x] T010 [P] Implement 5D Talent Dark/Light design tokens, skeleton shimmer keyframes, and `prefers-reduced-motion` rules in `src/app/globals.css`
- [x] T011 [P] Create `src/lib/utils.ts` (`cn`, `getInitials`, `normalizeEmail`) and reusable `src/components/ui/button.tsx`, `src/components/ui/skeleton.tsx`, and `src/components/ui/dropdown-menu.tsx`

**Checkpoint**: Database schema, migrations, seed script, and 5D Talent design tokens are ready.

---

## Phase 3: User Story 1 & User Story 2 — Invite-Only Google OAuth & Allowlist Enforcement (Priority: P1)

**Goal**: Allowlisted HR users sign in with Google and access protected routes; non-allowlisted users are immediately signed out and shown "Access Restricted — Invite Only".

**Independent Test**: Verify `normalizeEmail` and `requireHrUser()` unit tests pass (allowlisted -> returns user, non-allowlisted -> signs out + denies, DB failure -> fails closed).

- [x] T012 [P] [US1] Write unit tests in `tests/unit/auth.test.ts` covering email normalization, allowlist hit, allowlist miss (fail-closed + sign-out), and DB error handling
- [x] T013 [US1] Implement `src/lib/auth.ts` (`createSupabaseServerClient`, `createSupabaseBrowserClient`, `isEmailAllowed`, `requireHrUser` for pages and API routes)
- [x] T014 [US1] Implement `src/app/auth/callback/route.ts` handling Supabase OAuth PKCE code exchange, Drizzle `allowed_users` check, immediate `signOut()` + redirect to `/login?error=access_restricted` on mismatch, and redirect to `/dashboard` on success
- [x] T015 [US1] Implement `src/app/auth/signout/route.ts` clearing Supabase session cookies and redirecting to `/login`
- [x] T016 [US2] Implement `src/proxy.ts` (Next.js middleware) to refresh Supabase auth cookies and redirect unauthenticated requests on `/dashboard` and `/cv/*` to `/login`
- [x] T017 [US1] Build `/login` (`src/app/login/page.tsx` + client Google OAuth trigger) faithfully reproducing `2 · HR login-html/Login.dc.html` split-screen showcase with **Continue with Google** CTA, link to Careers page (`/`), Dark/Light toggle, and inline **Access Restricted — Invite Only** / **OAuth Cancelled** alerts

---

## Phase 4: User Story 3 — Theme System & Persistent HR Shell (Priority: P2)

**Goal**: Zero-flash Dark/Light theme switching persisted across reloads and the 64px persistent HR header wrapping all `(hr)` routes.

**Independent Test**: Toggle Dark/Light mode on `/login` and `/dashboard`, reload browser, verify no flash, logo swaps between dark/light marks, and user menu signs out cleanly.

- [x] T018 [P] [US3] Implement `src/components/theme-provider.tsx` and `src/components/theme-toggle.tsx` with `localStorage` persistence and inline anti-flash `<script>` in `src/app/layout.tsx`
- [x] T019 [US3] Configure `Space Grotesk`, `Inter`, and `JetBrains Mono` via `next/font/google` in `src/app/layout.tsx`
- [x] T020 [US3] Build `src/components/hr-header.tsx` matching `3 · Dashboard — CV library-html/Dashboard.dc.html` (5D Talent logo, `CV Library` / `Careers page` nav links, `ThemeToggle`, user initials badge + Radix sign-out dropdown)
- [x] T021 [US3] Implement protected `src/app/(hr)/layout.tsx` calling `requireHrUser()` server-side and rendering `<HrHeader />` around `{children}`

---

## Phase 5: Verification Gate

- [x] T022 Run `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, and `npm run build` — verify zero errors and confirm zero `@supabase/supabase-js` `.from()` / `.rpc()` calls exist in `src/`
