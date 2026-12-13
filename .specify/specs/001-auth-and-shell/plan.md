# Implementation Plan: Auth, Database Foundation & Application Shell

**Branch**: `001-auth-and-shell` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/001-auth-and-shell/spec.md`

## Summary

Bootstrap the standalone Next.js (App Router, strict TypeScript) application with the 5D Talent Dark/Light dual-theme design system (`Space Grotesk` + `Inter` + `JetBrains Mono`, 5DVR logo assets), initialize the portable PostgreSQL + `pgvector` schema via Drizzle ORM (`allowed_users`, `documents`, `public_upload_rate_limits`), implement invite-only Supabase Google OAuth gated by Drizzle `allowed_users` checks (`requireHrUser()`), and build the split-screen `/login` experience (Screen 2) plus the persistent 64px HR shell header.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS
**Primary Dependencies**: Next.js (App Router), React 19, Tailwind CSS, Radix UI (`@radix-ui/react-dropdown-menu`, `@radix-ui/react-dialog`, `@radix-ui/react-slot`), `lucide-react`, `drizzle-orm`, `postgres`, `drizzle-kit`, `@supabase/ssr`, `@supabase/supabase-js` (Auth & Storage only), `zod`
**Storage**: PostgreSQL with `pgvector` extension (`DATABASE_URL` transaction pooler for runtime, `DIRECT_URL` for migrations)
**Testing**: Vitest (`vitest`) for unit tests (`auth` email normalization, allowlist guard logic), `tsc --noEmit`, ESLint, `next build`
**Target Platform**: Vercel Serverless (Node.js runtime) + modern desktop/tablet browsers
**Project Type**: Standalone Next.js web application
**Performance Goals**: Zero theme flash on hydration, `< 100ms` allowlist check via primary-key lookup on `allowed_users`
**Constraints**: Zero `@supabase/supabase-js` DB queries or `auth.users` FKs; fail-closed auth on DB errors; WCAG AA contrast in both Dark and Light modes
**Scale/Scope**: Foundation slice (auth, DB schema, migrations, theme system, shared shell) used by slices `002`–`004`

## Constitution Check

- [x] **I. PostgreSQL & Drizzle Portability:** All tables (`allowed_users`, `documents`, `public_upload_rate_limits`) live in `public` schema via `drizzle-orm`; zero `auth.users` FKs; zero `supabase.from()`/`supabase.rpc()`.
- [x] **II. Storage Isolation:** No storage queries here; `documents.storage_key` stores relative paths only.
- [x] **III. Dual-Surface Access Control:** `requireHrUser()` enforces Supabase session + Drizzle `allowed_users` membership on all protected pages and `/api/documents/*`; non-allowlisted users are immediately signed out and redirected to `/login?error=access_restricted`.
- [x] **VIII. Visual Identity & Web Standards:** Exact 5D Talent Dark (`#09090B`) / Light (`#F5F5F7`) CSS custom properties, `next/font/google`, 5DVR logo assets copied to `public/brand/`, Server Components by default.

## Project Structure

### Documentation (this feature)

```text
.specify/specs/001-auth-and-shell/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
public/
└── brand/
    ├── logo-dark.png        # Copied from Frontend-Code-References (white mark for dark mode)
    └── logo-light.png       # Copied from Frontend-Code-References (dark mark for light mode)

src/
├── app/
│   ├── globals.css          # 5D Talent Dark/Light CSS tokens + skeleton shimmer + reduced-motion
│   ├── layout.tsx           # Root layout: next/font/google, anti-flash theme script, ThemeProvider
│   ├── login/
│   │   └── page.tsx         # Screen 2 split-screen HR Login + Google OAuth + Access Restricted banner
│   ├── auth/
│   │   ├── callback/
│   │   │   └── route.ts     # Supabase OAuth PKCE exchange + Drizzle allowed_users check
│   │   └── signout/
│   │       └── route.ts     # POST sign-out clearing session cookies
│   └── (hr)/
│       └── layout.tsx       # Protected HR layout calling requireHrUser() + rendering HrHeader
├── components/
│   ├── theme-provider.tsx   # Client context + localStorage persistence + class toggle
│   ├── theme-toggle.tsx     # Sun/Moon pill toggle matching reference screens
│   ├── hr-header.tsx        # 64px persistent HR header (logo, nav, theme toggle, user menu)
│   └── ui/
│       ├── button.tsx       # Accessible button primitive
│       ├── skeleton.tsx     # Theme-aware --s3 skeleton primitive (aria-busy, reduced-motion)
│       └── dropdown-menu.tsx# Radix DropdownMenu for account sign-out
├── db/
│   ├── index.ts             # Drizzle client over postgres(DATABASE_URL, { prepare: false })
│   ├── schema.ts            # allowedUsers, publicUploadRateLimits, documents (with HNSW/GIN indexes)
│   ├── seed.ts              # Idempotent seed script for SEED_ALLOWED_EMAILS
│   └── migrations/          # drizzle-kit generated SQL (starts with CREATE EXTENSION IF NOT EXISTS vector;)
├── lib/
│   ├── auth.ts              # createSupabaseServerClient(), getSessionUser(), requireHrUser(), normalizeEmail()
│   └── utils.ts             # cn() class merger, initials/avatar helpers
└── proxy.ts                 # Next.js middleware/proxy refreshing Supabase auth cookies & guarding /dashboard, /cv/*

drizzle.config.ts            # Drizzle Kit config using DIRECT_URL
.env.example                 # Complete documented env template
vitest.config.ts             # Vitest config with @/ path alias
```

**Structure Decision**: Single Next.js App Router codebase at repository root using route groups (`(hr)`) to enforce authentication centrally for all HR pages while keeping `/` (Careers) and `/login` publicly reachable.

## Complexity Tracking

No constitutional violations. All constraints are satisfied directly without extra abstraction layers.
