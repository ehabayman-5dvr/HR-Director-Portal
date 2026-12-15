# Implementation Plan: Semantic Search Relevance Tuning & Conversational Query Cleaning

**Branch**: `005-search-relevance-tuning` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `.specify/specs/005-search-relevance-tuning/spec.md`

## Summary

Improve semantic search precision for conversational HR queries (e.g., `"a person making games"`, `"someone who builds APIs"`, `"شخص يصمم ألعاب"`) without adding LLM latency, API costs, or database migrations: (1) deterministically strip English and Arabic conversational filler lead-ins right before calling `embedText()`, while keeping the raw trimmed query for SQL `ILIKE` matching; and (2) apply an env-configurable relative-gap distance cutoff (`effectiveMaxDistance = min(maxDistance, bestDistance + relativeMargin)`, default margin `0.12`) computed from a single Drizzle `MIN(cosineDistance)` lookup so weak unrelated tail results drop out automatically.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS
**Primary Dependencies**: Drizzle ORM (`drizzle-orm`, `cosineDistance`, `sql`), existing `embedText` in `src/lib/ai.ts`, Vitest
**Storage**: Existing PostgreSQL `public.documents` table + `summary_embedding` (`vector(1536)`) with HNSW index — zero schema or migration changes
**Testing**: Vitest unit tests in `tests/unit/search.test.ts` covering English/Arabic filler stripping, all-filler fallback, `getSemanticRelativeMargin()`, and `computeEffectiveMaxDistance()`
**Target Platform**: Vercel Serverless + local Next.js runtime
**Performance Goals**: Zero extra OpenAI calls (still 1 `embedText` call per semantic search); single fast aggregate query for `bestDistance`
**Constraints**: Zero LLM chat completion calls at search time (Constitution Principle VII); Drizzle ORM only (Constitution Principle I)

## Constitution Check

- [x] **I. Strict Database Portability:** Pure Drizzle ORM (`min`/`cosineDistance` over `documents`) — no `@supabase/supabase-js` or Supabase RPCs.
- [x] **IV. Modular AI Layer:** Reuses existing `embedText` from `src/lib/ai.ts`; zero `openai` imports inside `src/lib/search.ts`.
- [x] **VII. Zero-LLM Hybrid Search:** All query cleaning and relative-distance tightening happen deterministically in TypeScript + SQL.

## Project Structure

### Source & Config Changes (for this feature)

```text
.env.example                           # Document SEMANTIC_SEARCH_RELATIVE_MARGIN="0.12"
src/
└── lib/
    └── search.ts                      # Add normalizeSemanticQueryForEmbedding, DEFAULT_SEMANTIC_RELATIVE_MARGIN,
                                       # getSemanticRelativeMargin, computeEffectiveMaxDistance, identity fast path
                                       # (extractPhoneDigits / getIdentitySearchEligibility / buildIdentityMatchCondition),
                                       # and wire bestDistance cutoff
tests/
└── unit/
    └── search.test.ts                 # Unit tests for conversational filler stripping + relative-margin distance math
```

## Detailed Design

1. **Conversational Filler Stripping (`normalizeSemanticQueryForEmbedding`):**
   - Repeatedly strips leading English conversational wrappers (case-insensitive) such as:
     `looking for (a|an)?`, `searching for (a|an)?`, `someone (who|that)?`, `anybody (who|that)?`, `anyone (who|that)?`, `(a|an)?\s*(person|candidate|applicant|individual|people)\s*(who|that|with)?`
     as well as standalone leading articles (`a`, `an`, `the`) left behind after stripping.
   - Strips common Arabic conversational lead-ins such as `أبحث عن`, `ابحث عن`, `مطلوب`, `نحتاج`, `عايز`, `شخص`, `حد`, `مرشح`, `متقدم` when followed by additional search tokens.
   - Trims whitespace and returns the original `rawQuery.trim()` if normalization would yield an empty string.

2. **Relative-Gap Cutoff (`computeEffectiveMaxDistance` & `bestDistance`):**
   - `MAX_SEMANTIC_COSINE_DISTANCE = 0.64` (calibrated for `text-embedding-3-large` career-only embeddings) and `DEFAULT_SEMANTIC_RELATIVE_MARGIN = 0.12`.
   - `getSemanticRelativeMargin()` reads `process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN`, parses float in `[0, 1]`, and returns `0.12` on missing/invalid input (`0` disables relative tightening).
   - Inside `executeDocumentSearch()`, after obtaining `queryVector` and `maxDistance = getMaxSemanticDistance(normalizedQuery || params.q)`:
     - Keep `baseFilters = [...filters]` (all structured SQL predicates before semantic relevance is pushed).
     - When `relativeMargin > 0`, run a lightweight Drizzle aggregate over `baseFilters` + `isNotNull(documents.summaryEmbedding)` + `lte(cosineDistance(...), maxDistance)` selecting `sql<number | string | null>\`min(${cosineDistance(documents.summaryEmbedding, queryVector)})\``.
     - Parse numeric `bestDistance` (if finite) and compute `effectiveMaxDistance = computeEffectiveMaxDistance(maxDistance, bestDistance, relativeMargin)`.
     - Push `or(and(isNotNull(documents.summaryEmbedding), lte(cosineDistance(...), effectiveMaxDistance)), keywordCond)` into `filters` so both `count()` and paginated `select()` stay 100% synchronized.

3. **SQL-First Unique Identity Fast Path (`candidateName`, `candidateEmail`, `candidatePhone`):**
   - `getIdentitySearchEligibility(rawQuery)` enforces conservative thresholds so short skill terms (`"ar"`, `"ui"`, `"3d"`, `"2026"`) never misfire:
     - `matchName`: trimmed length `>= 3`, not containing `@`, and not a pure phone-digit query (word-prefix `ILIKE '${escaped}%'` or `ILIKE '% ${escaped}%'` on `candidate_name`).
     - `matchEmail`: trimmed length `>= 3` and not a phone-digit query (`%${escaped}%` when `@` is present, else `${escaped}%`).
     - `phoneDigits`: pure phone characters with `>= 5` digits matched via `regexp_replace(coalesce(candidate_phone, ''), '[^0-9]', '', 'g') LIKE '%${digits}%'`.
   - Inside `executeDocumentSearch()`, if `identityHit` finds at least 1 row under active structured filters, push `identityCond`, set `mode = 'sql'`, and skip `embedText()`.

4. **Career-Only `summary_embedding` (`src/lib/ai.ts`, `src/lib/ingestion.ts`, `src/lib/document-mutations.ts`):**
   - Exclude `candidateName` from `buildCompositeEmbeddingText()` and `EMBEDDING_FIELDS` so vector similarity reflects skills, titles, categories, languages, and summaries only—preventing non-existent name queries (e.g. `"omar karim"`) from matching unrelated candidates via regional name clustering.

## Complexity Tracking

No constitutional violations. Entire change is localized to `src/lib/search.ts`, `.env.example`, and `tests/unit/search.test.ts` with zero UI or database migrations required.
