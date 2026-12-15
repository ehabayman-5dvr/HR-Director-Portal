# Feature Specification: Semantic Search Relevance Tuning & Conversational Query Cleaning

**Feature Branch**: `005-search-relevance-tuning`

**Created**: 2026-12-14

**Status**: Draft

**Input**: Master `SPEC.md`, `.specify/memory/constitution.md`, `.specify/specs/003-dashboard-hybrid-search/spec.md`, and live testing feedback (`"a person making games"` matching unrelated CVs due to conversational filler diluting domain signal and a flat cosine cutoff).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Strip Conversational Lead-In Filler Before Embedding (Priority: P1)

When an HR user enters a conversational natural-language query (such as `"a person making games"`, `"someone who builds payment APIs"`, `"looking for a React developer"`, or `"شخص يصمم ألعاب"`), the search layer deterministically strips generic conversational lead-in filler words before calling `embedText()`, keeping the original query intact for SQL `ILIKE` keyword matching.

**Why this priority**: Generic terms like `"person"`, `"someone"`, `"candidate"`, and `"شخص"` pull query vectors toward every human CV profile in the database, artificially boosting unrelated candidates.

**Independent Test**: Pass `"a person making games"` and `"شخص يطور ألعاب"` into `normalizeSemanticQueryForEmbedding()` and verify filler prefixes are removed (`"making games"`, `"يطور ألعاب"`), while domain phrases (`"game developer"`, `"iOS developer"`) remain untouched.

**Acceptance Scenarios**:

1. **Given** an English conversational query like `"a person making games"` or `"someone who works on AR filters"`, **When** preparing the embedding input, **Then** generic lead-in filler (`"a person"`, `"someone who"`, `"candidate who"`, `"looking for a"`) is stripped so the embedded text preserves only the skill/role signal.
2. **Given** an Arabic conversational query like `"شخص يطور ألعاب"` or `"مطلوب مطور تطبيقات"`, **When** preparing the embedding input, **Then** Arabic conversational lead-ins (`"شخص"`, `"حد"`, `"مرشح"`, `"أبحث عن"`, `"مطلوب"`) are stripped cleanly.
3. **Given** an exact keyword query like `"a person"` where stripping would leave an empty string, **When** normalizing, **Then** the function falls back to the original trimmed query so `embedText()` never receives empty text.

---

### User Story 2 - Apply a Relative-Gap Cutoff Against the Top Match (Priority: P1)

When semantic search finds one or more relevant matches within the absolute distance ceiling (`maxDistance`), candidates whose cosine distance exceeds `bestDistance + relativeMargin` (default `0.12`) are filtered out automatically, preventing weak tail matches from polluting results when a strong domain match already exists.

**Why this priority**: Even with a flat threshold (`0.72` EN / `0.80` AR), broad queries can pull unrelated CVs just inside the boundary (`~0.69–0.71`). Tightening relative to `bestDistance` drops weak unrelated CVs while preserving true domain peers.

**Independent Test**: Search `"a person making games"` against a library containing a Game Developer CV (`distance ~0.52`) and a Backend Engineer CV (`distance ~0.70`); verify only the Game Developer CV returns (`0.52 + 0.12 = 0.64`), and verify pagination `total` matches the filtered set.

**Acceptance Scenarios**:

1. **Given** a library where the closest matching CV has cosine distance `0.50` and unrelated CVs sit at `0.68`, **When** `relativeMargin = 0.12` and `maxDistance = 0.72`, **Then** `effectiveMaxDistance` computes to `min(0.72, 0.50 + 0.12) = 0.62`, excluding unrelated `0.68` rows from both `items` and `total`.
2. **Given** two genuinely similar CVs at `0.50` and `0.56`, **When** searching with `relativeMargin = 0.12`, **Then** both CVs remain within `0.62` and appear in ranked order.
3. **Given** a CV whose text literally contains the query substring (`ILIKE` keyword match), **When** searching, **Then** keyword matches remain eligible via the `OR keywordCond` clause regardless of embedding distance.

---

### User Story 3 - Zero-LLM Search & Environment-Tunable Thresholds (Priority: P1)

All query cleaning and threshold adjustments run deterministically in TypeScript + Drizzle SQL with zero LLM calls at search time, zero extra OpenAI API calls, zero database schema changes, and full env-var tunability (`SEMANTIC_SEARCH_MAX_DISTANCE`, `SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC`, `SEMANTIC_SEARCH_RELATIVE_MARGIN`).

**Why this priority**: Preserves Constitution Principle VII (zero search-time LLMs) and lets ops/HR tune precision vs. recall via environment variables in `.env.local` and Vercel without code deploys.

**Independent Test**: Confirm `src/lib/search.ts` imports zero LLM completion APIs and `getSemanticRelativeMargin()` respects `SEMANTIC_SEARCH_RELATIVE_MARGIN` (including `'0'` to disable relative-gap filtering).

### User Story 4 - Direct SQL Identity Fast Path for Name, Email & Phone Lookups (Priority: P1)

When an HR user searches for a unique candidate identifier—such as a candidate's name (`"ehab ayman"`, `"sara"`), email address (`"sara.ahmed@gmail.com"`, `"@5d-vr.com"`), or phone number (`"+20 11 2940 1122"`, `"01129401122"`)—the search engine checks SQL identity columns first and, on match, returns only the matching candidate(s) directly without calling `embedText()` or pulling in semantically nearby regional names.

**Why this priority**: In dense vector space, regional names (e.g., `"Ehab Ayman"` and `"Sara Ahmed"`) cluster close together, causing exact name lookups to include unrelated people. Short-circuiting unique identity matches prevents false semantic matches and skips unnecessary embedding calls.

**Independent Test**: Search `"ehab ayman"` in a library containing both Ehab Ayman and Sara Ahmed; verify only Ehab Ayman returns. Search short skill keywords like `"ar"` or `"2026"`; verify they do not trigger the identity fast path and proceed through semantic search normally.

---

### Edge Cases

- What happens when `SEMANTIC_SEARCH_RELATIVE_MARGIN` is set to `"0"` or `"0.0"`? Relative-gap filtering is disabled and `computeEffectiveMaxDistance()` returns `maxDistance` unchanged.
- What happens when `SEMANTIC_SEARCH_RELATIVE_MARGIN` is unset or invalid (e.g., negative or non-numeric)? It safely falls back to `DEFAULT_SEMANTIC_RELATIVE_MARGIN` (`0.12`).
- What happens when zero rows pass `distance <= maxDistance`? `bestDistance` is `null`, `effectiveMaxDistance` stays `maxDistance`, and only keyword `ILIKE` matches (if any) are returned.
- What happens if all matching CVs have `summaryEmbedding IS NULL`? `MIN(cosineDistance)` returns `null` safely and keyword `ILIKE` matching still functions.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `src/lib/search.ts` MUST export `normalizeSemanticQueryForEmbedding(rawQuery: string): string` which strips common English and Arabic conversational filler lead-ins/phrases deterministically before calling `embedText()`, falling back to the trimmed original query if stripping empties the string.
- **FR-002**: `executeDocumentSearch()` MUST preserve the unstripped trimmed `params.q` for SQL `ILIKE` `keywordCond` matching.
- **FR-003**: `src/lib/search.ts` MUST keep `MAX_SEMANTIC_COSINE_DISTANCE = 0.64` (calibrated for `text-embedding-3-large`) and export `DEFAULT_SEMANTIC_RELATIVE_MARGIN = 0.12`, `getSemanticRelativeMargin(): number` (reading `SEMANTIC_SEARCH_RELATIVE_MARGIN`, allowing `0` to disable, clamping valid finite values to `[0, 1]`), and `computeEffectiveMaxDistance(maxDistance, bestDistance, relativeMargin): number`.
- **FR-004**: When `relativeMargin > 0`, `executeDocumentSearch()` MUST query the minimum `cosineDistance` (`bestDistance`) across rows matching the structured SQL filters + `summaryEmbedding IS NOT NULL` + `distance <= maxDistance`, then apply `effectiveMaxDistance = min(maxDistance, bestDistance + relativeMargin)` identically to both `count()` and the paginated document query.
- **FR-005**: Search MUST make zero LLM chat completion calls and require zero PostgreSQL schema or migration changes.
- **FR-006**: Before invoking `embedText()`, `executeDocumentSearch()` MUST check whether `params.q` matches unique candidate identity columns (`candidate_name` word-prefix for queries `>= 3` chars without `@`/phone format, `candidate_email` for queries `>= 3` chars, or `candidate_phone` digit-normalized match for `>= 5` digits). If one or more rows match inside active SQL filters, `executeDocumentSearch()` MUST short-circuit directly to SQL results (`mode: 'sql'`) and skip semantic search.
- **FR-007**: `buildCompositeEmbeddingText()` MUST exclude `candidate_name` so `summary_embedding` represents strictly career attributes (`Title`, `Categories`, `Seniority`, `Skills`, `Languages`, `Summary`), eliminating person-name clustering on non-existent name queries and removing name bias from capability searches.

### Key Entities

- **`documents`**: Read-only queries via Drizzle ORM (`cosineDistance` aggregate `MIN` + filtered `count()` and `select()`).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Conversational HR queries such as `"a person making games"` rank and filter cleanly to relevant game-development CVs without returning unrelated roles.
- **SC-002**: Both English (`"game developer"`, `"a person making games"`) and Arabic cross-lingual queries (`"مطور ألعاب"`, `"شخص يصمم ألعاب"`) remain fast (`< 50ms` DB query overhead beyond the single `embedText` call) with `total` matching visible paginated items.
- **SC-003**: `npx vitest run`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors.
