---
description: "Atomic task list for 005-search-relevance-tuning"
---

# Tasks: Semantic Search Relevance Tuning & Conversational Query Cleaning

**Input**: Design documents from `.specify/specs/005-search-relevance-tuning/`
**Prerequisites**: `003-dashboard-hybrid-search` complete, `spec.md`, `plan.md`

## Phase 1: Pure Normalization & Distance Math Helpers

- [x] T001 Implement `normalizeSemanticQueryForEmbedding()`, `DEFAULT_SEMANTIC_RELATIVE_MARGIN`, `getSemanticRelativeMargin()`, and `computeEffectiveMaxDistance()` in `src/lib/search.ts`

---

## Phase 2: Search Pipeline Wiring & Config

- [x] T002 Wire normalized embedding input (`normalizeSemanticQueryForEmbedding(params.q)`) + single Drizzle `MIN(cosineDistance)` lookup + `effectiveMaxDistance` cutoff into `executeDocumentSearch()` in `src/lib/search.ts`, keeping raw `params.q` for SQL `ILIKE` keyword fallback, and document `SEMANTIC_SEARCH_RELATIVE_MARGIN="0.12"` in `.env.example`

---

## Phase 3: Unit Tests & Verification Gate

- [x] T003 [P] Add unit tests in `tests/unit/search.test.ts` verifying English/Arabic conversational filler stripping, all-filler fallback behavior, `getSemanticRelativeMargin()` defaults/overrides (`0` to disable, invalid fallback), and `computeEffectiveMaxDistance()` bounds
- [x] T004 Implement SQL-first unique identity fast path (`extractPhoneDigits`, `getIdentitySearchEligibility`, `buildIdentityMatchCondition`) in `src/lib/search.ts`, exclude `candidateName` from `buildCompositeEmbeddingText()` / `EMBEDDING_FIELDS` (career-only embeddings), and add unit tests in `tests/unit/search.test.ts`, `ai-and-validation.test.ts`, and `preview-and-mutations.test.ts`
- [ ] T005 Run `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` — verify zero errors and confirm `"a person making games"` and unique name/email/phone queries return clean, accurate results in browser testing

**Checkpoint**: Search relevance tuning is verified, zero-LLM compliant, and ready to deploy.
