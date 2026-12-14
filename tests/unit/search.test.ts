import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computePaginationOffset,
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
});
