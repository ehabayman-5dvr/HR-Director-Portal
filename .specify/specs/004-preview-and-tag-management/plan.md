# Implementation Plan: Full-Screen CV Preview, Tag Editing & Permanent Deletion

**Branch**: `004-preview-and-tag-management` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/004-preview-and-tag-management/spec.md`

## Summary

Implement the full-screen split CV detail & native preview workspace (`/cv/[id]`, Screen 4 visual blueprint) with zero-CLS `loading.tsx` skeletons, Previous/Next CV navigation, native format preview (short-lived signed PDF URL, sanitized `mammoth` HTML for DOCX, extracted `word-extractor` text for DOC, plus original download via `storage.getSignedDownloadUrl()`), inline `review_reasons` callout, accessible Tag & Metadata Editor drawer with optimistic UI updates + `edited_fields` preservation + `after()` background re-embedding, and permanent Delete Confirmation modal (Screen 5 visual blueprint) deleting both the private storage object and PostgreSQL row.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS
**Primary Dependencies**: Next.js App Router, React 19, Tailwind CSS, Radix UI (`@radix-ui/react-dialog`), `drizzle-orm`, `mammoth` (`convertToHtml` for DOCX preview), `word-extractor` (for DOC preview), `sanitize-html` (strict server-side XSS sanitization for DOCX HTML), `zod`, `lucide-react`, `next/server` (`after`)
**Storage**: Private Supabase Storage via `src/lib/storage.ts` (`getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, `deleteFile`) + PostgreSQL `documents`
**Testing**: Vitest unit tests for DOCX HTML sanitization (stripping `<script>`, `onerror`, `javascript:` URLs), `PATCH /api/documents/[id]` Zod validation + `edited_fields` union + `needs_review` -> `completed` status sync, and idempotent delete cleanup
**Target Platform**: Vercel Serverless + modern desktop/tablet browsers
**Performance Goals**: Optimistic tag edits reflect in `< 100ms`; signed URLs expire in `<= 300s`; background re-embedding completes via `after()` without blocking save response
**Constraints**: Strict XSS sanitization on DOCX HTML; focus traps + keyboard navigation on all drawers/modals; permanent deletion removes both storage binary and DB row

## Constitution Check

- [x] **I & II. Portability & Storage Isolation:** All file access goes through `src/lib/storage.ts` (`getSignedPreviewUrl`, `getSignedDownloadUrl`, `downloadFileBuffer`, `deleteFile`) with relative keys; zero PDF conversion.
- [x] **V & VI. Human-in-the-Loop & Edit Preservation:** `PATCH /api/documents/[id]` updates SQL immediately, appends modified field names to `edited_fields`, clears `review_reasons` when HR marks reviewed, and re-embeds asynchronously via `after()`.
- [x] **VIII. Skeleton Loading & Accessibility:** `app/(hr)/cv/[id]/loading.tsx` + inline document viewer skeleton (`--s3`, `aria-busy="true"`, `prefers-reduced-motion`); Radix Dialog focus traps and Escape handling on Edit Drawer and Delete Modal.

## Project Structure

### Source Code (additions for this feature)

```text
src/
├── app/
│   ├── (hr)/
│   │   └── cv/
│   │       └── [id]/
│   │           ├── page.tsx                  # Server Component: fetch doc + prev/next neighbor IDs via Drizzle
│   │           ├── loading.tsx               # Zero-CLS split-screen skeleton matching CVView.dc.html
│   │           └── not-found.tsx             # Clean 404 state with "Back to library" button
│   └── api/
│       └── documents/
│           └── [id]/
│               ├── route.ts                  # GET single doc, PATCH tags/metadata (+ edited_fields + after() re-embed), DELETE permanent
│               └── preview/
│                   └── route.ts              # GET native preview payload (PDF signed URL / sanitized DOCX HTML / DOC text + download URL)
├── components/
│   └── cv/
│       ├── cv-detail-client.tsx              # Split-screen layout, Prev/Next nav, optimistic edit/delete orchestration
│       ├── cv-profile-sidebar.tsx            # Left sidebar: avatar, name/filename, review_reasons callout, actions, 2x2 facts, skills + confidence, contact
│       ├── cv-document-viewer.tsx            # Right pane: inline PDF viewer / sanitized DOCX paper canvas / DOC text canvas + refresh/zoom + skeleton
│       ├── edit-tags-drawer.tsx              # Accessible Radix slide-over drawer for editing all structured fields + chip inputs
│       └── delete-confirm-modal.tsx          # Screen 5 permanent deletion confirmation modal with focus trap
└── lib/
    └── preview.ts                            # buildDocumentPreview() (PDF signed URL, mammoth + sanitize-html for DOCX, word-extractor for DOC)
```

## Complexity Tracking

No constitutional violations. Server-side `sanitize-html` guarantees zero untrusted markup reaches HR browsers when previewing `.docx` files.
