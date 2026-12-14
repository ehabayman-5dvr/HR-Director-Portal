# Feature Specification: Auth, Database Foundation & Application Shell

**Feature Branch**: `001-auth-and-shell`

**Created**: 2026-12-09

**Status**: Completed

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, and `Resources/Frontend-Code-References/2 · HR login-html/Login.dc.html` + `3 · Dashboard — CV library-html/Dashboard.dc.html`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Allowlisted HR User Signs In with Google (Priority: P1)

An authorized HR team member visits `/login` (or clicks "HR login" from the public Careers page), sees the 5D Talent split-screen login experience, clicks **Continue with Google**, completes Google OAuth via Supabase Auth, is verified against the PostgreSQL `allowed_users` table via Drizzle, and lands on the `/dashboard` CV Library.

**Why this priority**: Protects all candidate PII and unlocks every downstream HR workflow.

**Independent Test**: Seed an email in `allowed_users`, authenticate with that Google account, and verify redirect to `/dashboard` with the user's name/initials rendered in the persistent header and sign-out working cleanly.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor navigates to `/dashboard` or `/cv/[id]`, **When** the server middleware/layout evaluates the request, **Then** they are redirected to `/login`.
2. **Given** a user whose email is in `public.allowed_users` completes Google OAuth, **When** `/auth/callback` runs, **Then** the session is established and the user is redirected to `/dashboard`.
3. **Given** an authenticated HR user clicks **Sign out** in the header account menu, **When** sign-out completes, **Then** the Supabase session cookie is cleared and the user is redirected to `/login`.

---

### User Story 2 - Non-Allowlisted Google Account Is Rejected (Priority: P1)

An unauthorized person attempts to sign in with a valid Google account that is not listed in `public.allowed_users`. The system immediately signs them out and displays an inline **Access Restricted — Invite Only** message on `/login`.

**Why this priority**: Enforces strict invite-only PII protection (Constitution Principle III).

**Independent Test**: Sign in with a Google account absent from `allowed_users` and confirm zero access to `/dashboard` or `/api/documents/*`, session immediately revoked, and "Access Restricted — Invite Only" banner displayed.

**Acceptance Scenarios**:

1. **Given** a Google account is NOT present in `public.allowed_users`, **When** OAuth callback completes, **Then** the server immediately calls `supabase.auth.signOut()`, redirects to `/login?error=access_restricted`, and displays the "Access Restricted — Invite Only" notice.
2. **Given** an HR user is removed from `public.allowed_users` while holding an existing session cookie, **When** they next access `/dashboard` or any `/api/documents/*` route, **Then** server-side verification rejects the request (redirect to `/login?error=access_restricted` for pages, `403 Forbidden` for APIs).

---

### User Story 3 - Cohesive 5D Talent Dark/Light Theme & Shell Navigation (Priority: P2)

Both public Careers visitors and authenticated HR users experience the 5D Talent visual design system (dark mode by default, toggleable to light mode, persisted across reloads without theme flash) and clean navigation between the HR **CV Library** (`/dashboard`) and **Careers page** (`/`).

**Why this priority**: Locks in visual fidelity with the reference HTML screens and establishes reusable UI primitives for all subsequent slices.

**Independent Test**: Toggle between Dark and Light mode on `/login` and `/dashboard`, reload the page, and verify zero flash of incorrect theme, correct logo variant (`dark` vs `light`), and WCAG AA contrast.

**Acceptance Scenarios**:

1. **Given** a first-time visitor opens `/login` or `/`, **When** the page loads, **Then** Dark mode (`#09090B` canvas, `#FF4D89` accent) is active by default with `Space Grotesk`, `Inter`, and `JetBrains Mono` fonts loaded.
2. **Given** a user clicks the Sun/Moon toggle in the header, **When** the preference changes to Light mode (`#F5F5F7` canvas, `#D4124F` accent), **Then** the theme updates immediately, swaps to the dark-ink 5DVR logo asset, and persists across page reloads.

---

### Edge Cases

- What happens if Google OAuth is cancelled by the user on the Google consent screen? Redirect cleanly to `/login?error=oauth_cancelled` with a dismissible retry message.
- What happens if `allowed_users` contains mixed-case email addresses (e.g., `Sara@5dvr.com` vs `sara@5dvr.com`)? Normalize emails with `.trim().toLowerCase()` on both storage and lookup.
- What happens if the database connection fails during the allowlist check? Fail closed (deny access) and show a temporary service-unavailable error rather than granting access.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST initialize a standalone Next.js (App Router, strict TypeScript) project with Tailwind CSS, Radix UI / shadcn primitives, and Drizzle ORM (`drizzle-orm`, `postgres`, `drizzle-kit`).
- **FR-002**: Initial Drizzle migration MUST enable `CREATE EXTENSION IF NOT EXISTS vector;` and create `public.allowed_users`, `public.documents` (with `1536`-dim `summary_embedding` HNSW index and GIN/B-tree metadata indexes), and `public.public_upload_rate_limits` with zero foreign keys to Supabase's `auth` schema.
- **FR-003**: System MUST encapsulate Supabase Auth helpers in `src/lib/auth.ts`, providing a reusable server guard `requireHrUser()` that verifies both the Supabase session and `public.allowed_users` membership via Drizzle.
- **FR-004**: `/login` MUST implement the split-screen design from `2 · HR login-html/Login.dc.html` (left: 5D Talent branding + "Reading incoming CVs" & "Sorted" showcase; right: "Welcome back" card with a primary **Continue with Google** OAuth button, link back to Careers page, Dark/Light toggle, and inline "Access Restricted — Invite Only" error state).
- **FR-005**: Authenticated HR pages MUST render the persistent 64px top header from `3 · Dashboard — CV library-html/Dashboard.dc.html` with 5D Talent logo, nav links (`CV Library`, `Careers page`), Dark/Light theme toggle, and signed-in user avatar/menu with Sign Out.
- **FR-006**: Every `/api/documents/*` route MUST call `requireHrUser()` server-side and return `401` (unauthenticated) or `403` (not allowlisted) on failure.
- **FR-007**: System MUST provide a Drizzle seed script (`src/db/seed.ts`) to insert initial admin/HR emails into `public.allowed_users` from an env variable (`SEED_ALLOWED_EMAILS`).

### Key Entities

- **`allowed_users`**: `email` (PK, lowercase text), `role` (`'admin' | 'hr_user'`), `created_at`.
- **`documents`**: Core CV entity defined in `SPEC.md` extended with nullable `candidate_name`, `current_title`, `candidate_email`, `candidate_phone`, `education`, `location`, `source` (`'careers_page' | 'hr_dashboard'`), `review_reasons` (`text[]`), and `edited_fields` (`text[]`).
- **`public_upload_rate_limits`**: `ip_hash` (HMAC-SHA256 with `RATE_LIMIT_SALT`), `created_at` (timestamptz) indexed on `(ip_hash, created_at)` for sliding-window rate limiting without storing raw IPs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of protected HR routes and `/api/documents/*` endpoints reject unauthenticated or non-allowlisted requests with zero candidate data leaked.
- **SC-002**: `drizzle-kit generate` and migration execution succeed cleanly against PostgreSQL with `pgvector`, with zero `@supabase/supabase-js` database calls anywhere in `src/`.
- **SC-003**: Dark/Light theme toggle and responsive desktop/tablet layouts match the reference HTML design tokens with zero hydration mismatch warnings.

## Assumptions

- Supabase project credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`), Google OAuth provider configuration, and `DATABASE_URL` / `DIRECT_URL` will be provided via `.env.local`.
- Initial allowlisted HR emails are managed via `src/db/seed.ts` or direct SQL in V1 (an in-app user-management admin panel is out of scope for V1).
