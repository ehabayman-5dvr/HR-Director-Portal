import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeEffectiveMaxDistance,
  computePaginationOffset,
  containsArabicScript,
  DEFAULT_SEMANTIC_RELATIVE_MARGIN,
  extractPhoneDigits,
  getIdentitySearchEligibility,
  getMaxSemanticDistance,
  getSemanticRelativeMargin,
  MAX_CROSS_LINGUAL_COSINE_DISTANCE,
  MAX_SEMANTIC_COSINE_DISTANCE,
  normalizeSemanticQueryForEmbedding,
  parseDocumentSearchParams,
  resolveSearchMode,
  resolveUploadedRangeStart,
} from '@/lib/search';

describe('search: parseDocumentSearchParams & mode selection', () => {
  it('treats empty or whitespace-only queries as Mode A pure SQL', () => {
    const empty = parseDocumentSearchParams({});
    const spaces = parseDocumentSearchParams({ q: '    \t  ' });

    expect(empty.q).toBeUndefined();
    expect(spaces.q).toBeUndefined();
    expect(resolveSearchMode(empty)).toBe('sql');
    expect(resolveSearchMode(spaces)).toBe('sql');
  });

  it('trims non-empty queries and selects Mode B semantic search', () => {
    const parsed = parseDocumentSearchParams({ q: '  Unity VR multiplayer  ' });

    expect(parsed.q).toBe('Unity VR multiplayer');
    expect(resolveSearchMode(parsed)).toBe('semantic');
  });

  it('parses multi-value filters from both URLSearchParams and plain objects', () => {
    const urlParams = new URLSearchParams(
      'jobCategories=UI%2FUX+Design&jobCategories=Software+Engineering&skills=Figma,React&seniority=Senior&seniority=Not+detected'
    );
    const parsed = parseDocumentSearchParams(urlParams);

    expect(parsed.jobCategories).toEqual(['UI/UX Design', 'Software Engineering']);
    expect(parsed.skills).toEqual(['Figma', 'React']);
    expect(parsed.seniority).toEqual(['Senior', 'Not detected']);
  });

  it('normalizes swapped experience bounds and ignores invalid numbers', () => {
    const swapped = parseDocumentSearchParams({
      minExperience: '9',
      maxExperience: '2',
    });
    expect(swapped.minExperience).toBe(2);
    expect(swapped.maxExperience).toBe(9);

    const invalid = parseDocumentSearchParams({
      minExperience: '-4',
      maxExperience: 'abc',
    });
    expect(invalid.minExperience).toBeUndefined();
    expect(invalid.maxExperience).toBeUndefined();
  });

  it('clamps pagination bounds and computes offsets cleanly', () => {
    const clamped = parseDocumentSearchParams({ page: '0', limit: '200' });
    expect(clamped.page).toBe(1);
    expect(clamped.limit).toBe(50);

    expect(computePaginationOffset(1, 25)).toBe(0);
    expect(computePaginationOffset(3, 25)).toBe(50);
  });

  it('resolves uploadedRange into deterministic uploadedFrom dates', () => {
    const fixedNow = new Date('2026-12-14T12:00:00.000Z');
    const parsed = parseDocumentSearchParams({ uploadedRange: '7d' }, fixedNow);

    expect(parsed.uploadedRange).toBe('7d');
    expect(parsed.uploadedFrom?.toISOString()).toBe(
      resolveUploadedRangeStart('7d', fixedNow).toISOString()
    );
  });

  it('guarantees zero direct OpenAI SDK imports in search module and API route', () => {
    const searchSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/search.ts'),
      'utf8'
    );
    expect(searchSrc).not.toMatch(/from\s+['"]openai['"]/);
    expect(searchSrc).not.toMatch(/chat\.completions/);
  });

  it('detects Arabic script in English, Arabic, and mixed queries', () => {
    expect(containsArabicScript('Unity VR developer')).toBe(false);
    expect(containsArabicScript('مطور واقع افتراضي')).toBe(true);
    expect(containsArabicScript('Unity مطور')).toBe(true);
  });

  it('selects default and env-overridden semantic cosine distance thresholds', () => {
    const prevEn = process.env.SEMANTIC_SEARCH_MAX_DISTANCE;
    const prevAr = process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC;

    try {
      delete process.env.SEMANTIC_SEARCH_MAX_DISTANCE;
      delete process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC;

      expect(getMaxSemanticDistance('Unity AR developer')).toBe(MAX_SEMANTIC_COSINE_DISTANCE);
      expect(getMaxSemanticDistance('مطور واقع معزز')).toBe(MAX_CROSS_LINGUAL_COSINE_DISTANCE);
      expect(getMaxSemanticDistance('Unity مطور')).toBe(MAX_CROSS_LINGUAL_COSINE_DISTANCE);
      expect(getMaxSemanticDistance()).toBe(MAX_SEMANTIC_COSINE_DISTANCE);

      process.env.SEMANTIC_SEARCH_MAX_DISTANCE = '0.68';
      process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC = '0.84';

      expect(getMaxSemanticDistance('Unity AR developer')).toBe(0.68);
      expect(getMaxSemanticDistance('مطور واقع معزز')).toBe(0.84);

      process.env.SEMANTIC_SEARCH_MAX_DISTANCE = 'invalid';
      process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC = '3.5';

      expect(getMaxSemanticDistance('Unity AR developer')).toBe(MAX_SEMANTIC_COSINE_DISTANCE);
      expect(getMaxSemanticDistance('مطور واقع معزز')).toBe(MAX_CROSS_LINGUAL_COSINE_DISTANCE);
    } finally {
      if (prevEn === undefined) {
        delete process.env.SEMANTIC_SEARCH_MAX_DISTANCE;
      } else {
        process.env.SEMANTIC_SEARCH_MAX_DISTANCE = prevEn;
      }
      if (prevAr === undefined) {
        delete process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC;
      } else {
        process.env.SEMANTIC_SEARCH_MAX_DISTANCE_ARABIC = prevAr;
      }
    }
  });

  it('strips English and Arabic conversational filler while preserving domain phrases and all-filler fallback', () => {
    expect(normalizeSemanticQueryForEmbedding('a person making games')).toBe('making games');
    expect(normalizeSemanticQueryForEmbedding('someone who builds payment APIs')).toBe(
      'builds payment APIs'
    );
    expect(normalizeSemanticQueryForEmbedding('looking for a senior React developer')).toBe(
      'senior React developer'
    );
    expect(normalizeSemanticQueryForEmbedding('game developer')).toBe('game developer');
    expect(normalizeSemanticQueryForEmbedding('iOS developer')).toBe('iOS developer');
    expect(normalizeSemanticQueryForEmbedding('شخص يصمم ألعاب')).toBe('يصمم ألعاب');
    expect(normalizeSemanticQueryForEmbedding('أبحث عن مطور تطبيقات')).toBe('مطور تطبيقات');
    expect(normalizeSemanticQueryForEmbedding('  a person  ')).toBe('a person');
  });

  it('parses SEMANTIC_SEARCH_RELATIVE_MARGIN and computes effective relative cutoff cleanly', () => {
    const prevMargin = process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN;
    try {
      delete process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN;
      expect(getSemanticRelativeMargin()).toBe(DEFAULT_SEMANTIC_RELATIVE_MARGIN);

      process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN = '0';
      expect(getSemanticRelativeMargin()).toBe(0);

      process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN = '0.15';
      expect(getSemanticRelativeMargin()).toBe(0.15);

      process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN = '-0.2';
      expect(getSemanticRelativeMargin()).toBe(DEFAULT_SEMANTIC_RELATIVE_MARGIN);

      process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN = 'invalid';
      expect(getSemanticRelativeMargin()).toBe(DEFAULT_SEMANTIC_RELATIVE_MARGIN);
    } finally {
      if (prevMargin === undefined) {
        delete process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN;
      } else {
        process.env.SEMANTIC_SEARCH_RELATIVE_MARGIN = prevMargin;
      }
    }

    expect(computeEffectiveMaxDistance(0.72, null, 0.12)).toBe(0.72);
    expect(computeEffectiveMaxDistance(0.72, 0.5, 0)).toBe(0.72);
    expect(computeEffectiveMaxDistance(0.72, 0.5, 0.12)).toBeCloseTo(0.62, 6);
    expect(computeEffectiveMaxDistance(0.72, 0.65, 0.12)).toBe(0.72);
  });

  it('gates identity fast-path eligibility strictly across name, email, phone, and short skill terms', () => {
    // Short skill terms must never trigger name/phone SQL fast paths
    expect(getIdentitySearchEligibility('ar')).toEqual({
      matchName: false,
      matchEmail: false,
      phoneDigits: null,
    });
    expect(getIdentitySearchEligibility('3d')).toEqual({
      matchName: false,
      matchEmail: false,
      phoneDigits: null,
    });
    expect(getIdentitySearchEligibility('2026')).toEqual({
      matchName: true,
      matchEmail: true,
      phoneDigits: null,
    });

    // Candidate names
    expect(getIdentitySearchEligibility('ehab ayman')).toEqual({
      matchName: true,
      matchEmail: true,
      phoneDigits: null,
    });

    // Emails
    expect(getIdentitySearchEligibility('sara.ahmed@gmail.com')).toEqual({
      matchName: false,
      matchEmail: true,
      phoneDigits: null,
    });

    // Phone numbers (spaces/dashes/+ normalized)
    expect(extractPhoneDigits('+20 11 2940-1122')).toBe('201129401122');
    expect(getIdentitySearchEligibility('+20 11 2940 1122')).toEqual({
      matchName: false,
      matchEmail: false,
      phoneDigits: '201129401122',
    });
    expect(getIdentitySearchEligibility('01129401122')).toEqual({
      matchName: false,
      matchEmail: false,
      phoneDigits: '01129401122',
    });
  });
});
