import {
  and,
  arrayOverlaps,
  asc,
  cosineDistance,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { embedText } from '@/lib/ai';
import {
  DOCUMENT_SORTS,
  NOT_DETECTED_SENIORITY,
  PROCESSING_STATUSES,
  SENIORITY_FILTER_OPTIONS,
  UPLOADED_RANGES,
  type DashboardDocumentItem,
  type DashboardStats,
  type DocumentSearchParams,
  type DocumentSearchResult,
  type DocumentSort,
  type FilterFacets,
  type ProcessingStatus,
  type UploadedRange,
} from '@/lib/search-types';

export {
  DOCUMENT_SORTS,
  NOT_DETECTED_SENIORITY,
  PROCESSING_STATUSES,
  SENIORITY_FILTER_OPTIONS,
  UPLOADED_RANGES,
  type DashboardDocumentItem,
  type DashboardStats,
  type DocumentSearchParams,
  type DocumentSearchResult,
  type DocumentSort,
  type FilterFacets,
  type ProcessingStatus,
  type UploadedRange,
};

type RawParamSource =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function readValues(source: RawParamSource, keys: string[]): string[] {
  const raw: string[] = [];

  if (source instanceof URLSearchParams) {
    for (const key of keys) {
      for (const value of source.getAll(key)) {
        raw.push(value);
      }
    }
  } else {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'string') {
        raw.push(value);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'string') {
            raw.push(item);
          }
        }
      }
    }
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    for (const part of entry.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      out.push(trimmed);
    }
  }
  return out;
}

function readSingle(source: RawParamSource, key: string): string | undefined {
  if (source instanceof URLSearchParams) {
    return source.get(key) ?? undefined;
  }
  const value = source[key];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

function parseOptionalInt(raw: string | undefined, min = 0): number | undefined {
  if (!raw || raw.trim() === '') return undefined;
  const num = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(num) || num < min) return undefined;
  return num;
}

function parseOptionalDate(raw: string | undefined): Date | undefined {
  if (!raw || raw.trim() === '') return undefined;
  const parsed = new Date(raw.trim());
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function resolveUploadedRangeStart(range: UploadedRange, now = new Date()): Date {
  if (range === 'today') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

const EnumStatusSchema = z.enum(PROCESSING_STATUSES);
const EnumSortSchema = z.enum(DOCUMENT_SORTS);
const EnumRangeSchema = z.enum(UPLOADED_RANGES);

export function parseDocumentSearchParams(
  source: RawParamSource,
  now = new Date()
): DocumentSearchParams {
  const rawQuery = readSingle(source, 'q')?.trim();
  const q = rawQuery && rawQuery.length > 0 ? rawQuery : undefined;

  const jobCategories = readValues(source, ['jobCategories', 'jobCategories[]', 'category']);
  const seniority = readValues(source, ['seniority', 'seniority[]']);
  const skills = readValues(source, ['skills', 'skills[]']);

  let minExperience = parseOptionalInt(readSingle(source, 'minExperience'), 0);
  let maxExperience = parseOptionalInt(readSingle(source, 'maxExperience'), 0);
  if (
    minExperience !== undefined &&
    maxExperience !== undefined &&
    minExperience > maxExperience
  ) {
    [minExperience, maxExperience] = [maxExperience, minExperience];
  }

  const statusParsed = EnumStatusSchema.safeParse(readSingle(source, 'status'));
  const status = statusParsed.success ? statusParsed.data : undefined;

  const rangeParsed = EnumRangeSchema.safeParse(readSingle(source, 'uploadedRange'));
  const uploadedRange = rangeParsed.success ? rangeParsed.data : undefined;

  const explicitFrom = parseOptionalDate(readSingle(source, 'uploadedFrom'));
  const uploadedFrom =
    explicitFrom ?? (uploadedRange ? resolveUploadedRangeStart(uploadedRange, now) : undefined);
  const uploadedTo = parseOptionalDate(readSingle(source, 'uploadedTo'));

  const sortParsed = EnumSortSchema.safeParse(readSingle(source, 'sort'));
  const sort: DocumentSort = sortParsed.success ? sortParsed.data : 'newest';

  const rawPage = parseOptionalInt(readSingle(source, 'page'), 1);
  const page = rawPage ?? 1;

  const rawLimit = parseOptionalInt(readSingle(source, 'limit'), 1);
  const limit = Math.min(50, Math.max(1, rawLimit ?? 25));

  return {
    q,
    jobCategories,
    seniority,
    minExperience,
    maxExperience,
    skills,
    status,
    uploadedRange,
    uploadedFrom,
    uploadedTo,
    sort,
    page,
    limit,
  };
}

export function resolveSearchMode(
  params: Pick<DocumentSearchParams, 'q'>
): 'sql' | 'semantic' {
  return params.q && params.q.trim().length > 0 ? 'semantic' : 'sql';
}

export function computePaginationOffset(page: number, limit: number): number {
  return (Math.max(1, page) - 1) * limit;
}

function buildSqlFilters(params: DocumentSearchParams): SQL[] {
  const filters: SQL[] = [];

  if (params.jobCategories.length > 0) {
    filters.push(arrayOverlaps(documents.jobCategories, params.jobCategories));
  }

  if (params.seniority.length > 0) {
    const includeNull = params.seniority.includes(NOT_DETECTED_SENIORITY);
    const knownLevels = params.seniority.filter(
      (level) => level !== NOT_DETECTED_SENIORITY
    );

    if (includeNull && knownLevels.length > 0) {
      const combined = or(
        inArray(documents.seniorityLevel, knownLevels),
        isNull(documents.seniorityLevel)
      );
      if (combined) filters.push(combined);
    } else if (includeNull) {
      filters.push(isNull(documents.seniorityLevel));
    } else if (knownLevels.length > 0) {
      filters.push(inArray(documents.seniorityLevel, knownLevels));
    }
  }

  if (params.minExperience !== undefined) {
    filters.push(gte(documents.experienceYears, params.minExperience));
  }
  if (params.maxExperience !== undefined) {
    filters.push(lte(documents.experienceYears, params.maxExperience));
  }

  if (params.skills.length > 0) {
    filters.push(arrayOverlaps(documents.skills, params.skills));
  }

  if (params.status) {
    filters.push(eq(documents.processingStatus, params.status));
  }

  if (params.uploadedFrom) {
    filters.push(gte(documents.uploadedAt, params.uploadedFrom));
  }
  if (params.uploadedTo) {
    filters.push(lte(documents.uploadedAt, params.uploadedTo));
  }

  return filters;
}

const DOCUMENT_SELECT_FIELDS = {
  id: documents.id,
  fileName: documents.fileName,
  fileType: documents.fileType,
  source: documents.source,
  candidateName: documents.candidateName,
  currentTitle: documents.currentTitle,
  jobCategories: documents.jobCategories,
  seniorityLevel: documents.seniorityLevel,
  experienceYears: documents.experienceYears,
  skills: documents.skills,
  languages: documents.languages,
  summary: documents.summary,
  processingStatus: documents.processingStatus,
  errorMessage: documents.errorMessage,
  confidence: documents.confidence,
  needsReview: documents.needsReview,
  reviewReasons: documents.reviewReasons,
  uploadedAt: documents.uploadedAt,
};

export const MAX_SEMANTIC_COSINE_DISTANCE = 0.72;
export const MAX_CROSS_LINGUAL_COSINE_DISTANCE = 0.80;
export const DEFAULT_SEMANTIC_RELATIVE_MARGIN = 0.12;

const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

const ENGLISH_LEAD_IN_PATTERNS: readonly RegExp[] = [
  /^(?:(?:i['’]?m|we['’]?re)\s+)?(?:looking|searching)\s+for\s+/i,
  /^(?:find|show|get)\s+(?:me\s+)?/i,
  /^(?:(?:a|an|the)\s+)?(?:person|people|someone|somebody|anyone|anybody|candidate|applicant|individual)\b(?:\s+(?:who|that|with|is|are|can))*\s+/i,
];

const ARABIC_LEAD_IN_PATTERNS: readonly RegExp[] = [
  /^(?:أبحث|ابحث|ببحث)\s+عن\s+/,
  /^(?:بدور|ادور|أدور)\s+(?:على|عن)\s+/,
  /^(?:مطلوب|نحتاج|محتاج|عايز)\s+/,
  /^(?:شخص|حد|مرشح|متقدم)(?:\s+(?:يقوم\s+بـ?|يعمل\s+(?:على|في)|بيعمل|لديه|عنده))*\s+/,
];

export function containsArabicScript(text: string): boolean {
  return ARABIC_SCRIPT_REGEX.test(text);
}

/**
 * Deterministically strips generic English/Arabic conversational lead-in filler
 * before generating query embeddings, while falling back to the trimmed original
 * query if stripping leaves nothing behind.
 */
export function normalizeSemanticQueryForEmbedding(rawQuery: string): string {
  const collapsed = rawQuery.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';

  let current = collapsed;
  let strippedWrapper = false;
  let changed = true;

  while (changed) {
    changed = false;
    for (const pattern of ENGLISH_LEAD_IN_PATTERNS) {
      const next = current.replace(pattern, '').trim();
      if (next !== current) {
        current = next;
        changed = true;
        strippedWrapper = true;
      }
    }
    for (const pattern of ARABIC_LEAD_IN_PATTERNS) {
      const next = current.replace(pattern, '').trim();
      if (next !== current) {
        current = next;
        changed = true;
        strippedWrapper = true;
      }
    }
  }

  if (strippedWrapper) {
    current = current.replace(/^(?:a|an|the)\s+/i, '').trim();
  }

  return current.length > 0 ? current : collapsed;
}

export function getMaxSemanticDistance(query?: string): number {
  const isArabic = Boolean(query && containsArabicScript(query));
  const raw = isArabic
    ? process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC?.trim()
    : process.env.SEMANTIC_SEARCH_MAX_DISTANCE?.trim();
  const fallback = isArabic ? MAX_CROSS_LINGUAL_COSINE_DISTANCE : MAX_SEMANTIC_COSINE_DISTANCE;
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 2 ? parsed : fallback;
}

export function getSemanticRelativeMargin(): number {
  const raw = process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN?.trim();
  if (!raw) return DEFAULT_SEMANTIC_RELATIVE_MARGIN;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1
    ? parsed
    : DEFAULT_SEMANTIC_RELATIVE_MARGIN;
}

export function computeEffectiveMaxDistance(
  maxDistance: number,
  bestDistance: number | null,
  relativeMargin: number
): number {
  if (
    bestDistance === null ||
    !Number.isFinite(bestDistance) ||
    !Number.isFinite(relativeMargin) ||
    relativeMargin <= 0
  ) {
    return maxDistance;
  }
  return Math.min(maxDistance, bestDistance + relativeMargin);
}

export interface IdentitySearchEligibility {
  matchName: boolean;
  matchEmail: boolean;
  phoneDigits: string | null;
}

export function extractPhoneDigits(rawQuery: string): string {
  return rawQuery.replace(/\D/g, '');
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Determines which unique identity columns (`candidate_name`, `candidate_email`,
 * `candidate_phone`) may short-circuit semantic search without catching short
 * skill terms like `"ar"` or `"3d"`.
 */
export function getIdentitySearchEligibility(
  rawQuery: string
): IdentitySearchEligibility {
  const collapsed = rawQuery.replace(/\s+/g, ' ').trim();
  const digits = extractPhoneDigits(collapsed);
  const isPhoneQuery = digits.length >= 5 && /^[\d\s+\-().]+$/.test(collapsed);

  return {
    matchName: collapsed.length >= 3 && !collapsed.includes('@') && !isPhoneQuery,
    matchEmail: collapsed.length >= 3 && !isPhoneQuery,
    phoneDigits: isPhoneQuery ? digits : null,
  };
}

export function buildIdentityMatchCondition(rawQuery: string): SQL | undefined {
  const collapsed = rawQuery.replace(/\s+/g, ' ').trim();
  if (!collapsed) return undefined;

  const eligibility = getIdentitySearchEligibility(collapsed);
  const escaped = escapeLikePattern(collapsed);
  const clauses: SQL[] = [];

  if (eligibility.matchName) {
    clauses.push(ilike(documents.candidateName, `${escaped}%`));
    clauses.push(ilike(documents.candidateName, `% ${escaped}%`));
  }

  if (eligibility.matchEmail) {
    const emailPattern = collapsed.includes('@') ? `%${escaped}%` : `${escaped}%`;
    clauses.push(ilike(documents.candidateEmail, emailPattern));
  }

  if (eligibility.phoneDigits) {
    clauses.push(
      sql`regexp_replace(coalesce(${documents.candidatePhone}, ''), '[^0-9]', '', 'g') LIKE ${`%${eligibility.phoneDigits}%`}`
    );
  }

  if (clauses.length === 0) return undefined;
  return or(...clauses);
}

/**
 * Executes Mode A (pure Drizzle SQL) when `q` is empty, or Mode B (single
 * `embedText(q)` call + Drizzle SQL WHERE + pgvector `cosineDistance` ranking)
 * when `q` is present — with zero LLM chat completion calls at search time.
 */
export async function executeDocumentSearch(
  params: DocumentSearchParams,
  deps?: { embed?: (text: string) => Promise<number[]> }
): Promise<DocumentSearchResult> {
  const mode = resolveSearchMode(params);
  let resolvedMode: 'sql' | 'semantic' = mode;
  const filters = buildSqlFilters(params);
  const offset = computePaginationOffset(params.page, params.limit);

  let queryVector: number[] | null = null;
  let searchWarning: string | undefined;

  if (mode === 'semantic' && params.q) {
    const identityCond = buildIdentityMatchCondition(params.q);
    let matchedIdentity = false;

    if (identityCond) {
      const identityHit = await db
        .select({ id: documents.id })
        .from(documents)
        .where(and(...filters, identityCond))
        .limit(1);

      if (identityHit.length > 0) {
        filters.push(identityCond);
        resolvedMode = 'sql';
        matchedIdentity = true;
      }
    }

    if (!matchedIdentity) {
      const embed = deps?.embed ?? embedText;
      const pattern = `%${params.q}%`;
      const keywordCond = or(
        ilike(documents.candidateName, pattern),
        ilike(documents.fileName, pattern),
        ilike(documents.currentTitle, pattern),
        ilike(documents.summary, pattern),
        sql`array_to_string(${documents.skills}, ' ') ILIKE ${pattern}`,
        sql`array_to_string(${documents.jobCategories}, ' ') ILIKE ${pattern}`
      );

      try {
        const embeddingQuery = normalizeSemanticQueryForEmbedding(params.q);
        queryVector = await embed(embeddingQuery);

        const distanceExpr = cosineDistance(documents.summaryEmbedding, queryVector);
        const maxDistance = getMaxSemanticDistance(embeddingQuery || params.q);
        const relativeMargin = getSemanticRelativeMargin();

        let bestDistance: number | null = null;
        if (relativeMargin > 0) {
          const bestRows = await db
            .select({
              minDist: sql<number | string | null>`min(${distanceExpr})`,
            })
            .from(documents)
            .where(
              and(
                ...filters,
                isNotNull(documents.summaryEmbedding),
                lte(distanceExpr, maxDistance)
              )
            );

          const rawMin = bestRows[0]?.minDist;
          const parsedMin =
            typeof rawMin === 'number'
              ? rawMin
              : typeof rawMin === 'string'
                ? Number.parseFloat(rawMin)
                : Number.NaN;
          if (Number.isFinite(parsedMin)) {
            bestDistance = parsedMin;
          }
        }

        const effectiveMaxDistance = computeEffectiveMaxDistance(
          maxDistance,
          bestDistance,
          relativeMargin
        );

        const relevanceCond = or(
          and(isNotNull(documents.summaryEmbedding), lte(distanceExpr, effectiveMaxDistance)),
          keywordCond
        );
        if (relevanceCond) {
          filters.push(relevanceCond);
        }
      } catch (err) {
        console.error('[search] Embedding failed, falling back to SQL keyword match:', err);
        searchWarning =
          'Semantic search is temporarily unavailable; showing keyword matches instead.';
        if (keywordCond) {
          filters.push(keywordCond);
        }
      }
    }
  }

  const whereClause = filters.length > 0 ? and(...filters) : undefined;

  const orderBy = queryVector
    ? [
        sql`CASE WHEN ${documents.summaryEmbedding} IS NULL THEN 1 ELSE 0 END ASC`,
        asc(cosineDistance(documents.summaryEmbedding, queryVector)),
        desc(documents.uploadedAt),
      ]
    : params.sort === 'oldest'
      ? [asc(documents.uploadedAt)]
      : params.sort === 'experience_desc'
        ? [
            sql`${documents.experienceYears} DESC NULLS LAST`,
            desc(documents.uploadedAt),
          ]
        : [desc(documents.uploadedAt)];

  const [items, countRows] = await Promise.all([
    db
      .select(DOCUMENT_SELECT_FIELDS)
      .from(documents)
      .where(whereClause)
      .orderBy(...orderBy)
      .limit(params.limit)
      .offset(offset),
    db.select({ total: count() }).from(documents).where(whereClause),
  ]);

  return {
    items,
    total: Number(countRows[0]?.total ?? 0),
    page: params.page,
    limit: params.limit,
    mode: resolvedMode,
    ...(searchWarning ? { searchWarning } : {}),
  };
}

export async function getDashboardStats(now = new Date()): Promise<DashboardStats> {
  const startOfToday = resolveUploadedRangeStart('today', now);

  const [totalRows, todayRows, reviewRows] = await Promise.all([
    db.select({ total: count() }).from(documents),
    db
      .select({ total: count() })
      .from(documents)
      .where(gte(documents.uploadedAt, startOfToday)),
    db
      .select({ total: count() })
      .from(documents)
      .where(eq(documents.processingStatus, 'needs_review')),
  ]);

  return {
    totalCount: Number(totalRows[0]?.total ?? 0),
    newTodayCount: Number(todayRows[0]?.total ?? 0),
    needsReviewCount: Number(reviewRows[0]?.total ?? 0),
  };
}

export async function getFilterFacets(): Promise<FilterFacets> {
  const [catResult, skillResult] = await Promise.all([
    db.execute<{ value: string }>(sql`
      SELECT val AS value
      FROM (
        SELECT unnest(${documents.jobCategories}) AS val
        FROM ${documents}
      ) AS expanded
      WHERE val IS NOT NULL AND btrim(val) <> ''
      GROUP BY val
      ORDER BY COUNT(*) DESC, val ASC
      LIMIT 30
    `),
    db.execute<{ value: string }>(sql`
      SELECT val AS value
      FROM (
        SELECT unnest(${documents.skills}) AS val
        FROM ${documents}
      ) AS expanded
      WHERE val IS NOT NULL AND btrim(val) <> ''
      GROUP BY val
      ORDER BY COUNT(*) DESC, val ASC
      LIMIT 40
    `),
  ]);

  return {
    jobCategories: catResult.map((row) => row.value),
    skills: skillResult.map((row) => row.value),
  };
}
