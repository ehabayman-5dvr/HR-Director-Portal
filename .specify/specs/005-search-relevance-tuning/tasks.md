---
description: "Atomic task list for 005-search-relevance-tuning"
---

# Tasks: Semantic Search Relevance Tuning & Conversational Query Cleaning

**Input**: Design documents from `.specify/specs/005-search-relevance-tuning/`
**Prerequisites**: `003-dashboard-hybrid-search` complete, `spec.md`, `plan.md`

## Phase 1: Pure Normalization & Distance Math Helpers

- [ ] T001 Implement `normalizeSemanticQueryForEmbedding()`, `DEFAULT_SEMANTIC_RELATIVE_MARGIN`, `getSemanticRelativeMargin()`, and `computeEffectiveMaxDistance()` in `src/lib/search.ts`

---

## Phase 2: Search Pipeline Wiring & Config

- [ ] T002 Wire normalized embedding input (`normalizeSemanticQueryForEmbedding(params.q)`) + single Drizzle `MIN(cosineDistance)` lookup + `effectiveMaxDistance` cutoff into `executeDocumentSearch()` in `src/lib/search.ts`, keeping raw `params.q` for SQL `ILIKE` keyword fallback, and document `SEMANTIC_SEARCH_RELATIVE_MARGIN="0.12"` in `.env.example`

---

## Phase 3: Unit Tests & Verification Gate

- [ ] T003 [P] Add unit tests in `tests/unit/search.test.ts` verifying English/Arabic conversational filler stripping, all-filler fallback behavior, `getSemanticRelativeMargin()` defaults/overrides (`0` to disable, invalid fallback), and `computeEffectiveMaxDistance()` bounds
- [ ] T004 Run `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` — verify zero errors and confirm `"a person making games"` narrows cleanly to relevant game-development CVs in local browser testing

**Checkpoint**: Search relevance tuning is verified, zero-LLM compliant, and ready to deploy.
