import { describe, expect, it, vi } from 'vitest';
import {
  buildDocumentPatchUpdate,
  DocumentPatchSchema,
  executePermanentDelete,
  isValidUuid,
} from '@/lib/document-mutations';
import { sanitizeDocxHtml } from '@/lib/preview';

describe('preview: sanitizeDocxHtml', () => {
  it('strips script tags, inline event handlers, iframes, and javascript URLs', () => {
    const dirty = `
      <h1>Jane Doe</h1>
      <script>alert("xss")</script>
      <p onclick="stealCookies()">Senior Engineer</p>
      <img src="x" onerror="alert(1)" />
      <iframe src="https://evil.example"></iframe>
      <a href="javascript:alert(1)">Bad Link</a>
      <a href="https://github.com/janedoe" title="GitHub">GitHub</a>
      <ul><li>TypeScript</li><li>Next.js</li></ul>
      <table><thead><tr><th>Role</th></tr></thead><tbody><tr><td>Lead</td></tr></tbody></table>
    `;

    const clean = sanitizeDocxHtml(dirty);

    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/onclick=/i);
    expect(clean).not.toMatch(/onerror=/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).toContain('<h1>Jane Doe</h1>');
    expect(clean).toContain('<p>Senior Engineer</p>');
    expect(clean).toContain('<ul><li>TypeScript</li><li>Next.js</li></ul>');
    expect(clean).toContain('<table><thead><tr><th>Role</th></tr></thead><tbody><tr><td>Lead</td></tr></tbody></table>');
    expect(clean).toContain('href="https://github.com/janedoe"');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).toContain('target="_blank"');
  });
});

describe('mutations: DocumentPatchSchema & UUID validation', () => {
  it('validates RFC-4122 UUIDs', () => {
    expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isValidUuid('not-a-uuid')).toBe(false);
  });

  it('accepts valid tag & metadata edits and trims whitespace', () => {
    const parsed = DocumentPatchSchema.safeParse({
      candidateName: '  Mariam Tarek  ',
      currentTitle: '  ',
      candidateEmail: ' mariam@example.com ',
      seniorityLevel: 'Senior',
      experienceYears: 7,
      skills: ['Rust', 'TypeScript'],
      needsReview: false,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.candidateName).toBe('Mariam Tarek');
      expect(parsed.data.currentTitle).toBeNull();
      expect(parsed.data.candidateEmail).toBe('mariam@example.com');
      expect(parsed.data.experienceYears).toBe(7);
    }
  });

  it('rejects negative experienceYears, invalid seniorityLevel, and malformed email', () => {
    const badExp = DocumentPatchSchema.safeParse({ experienceYears: -2 });
    const badFloat = DocumentPatchSchema.safeParse({ experienceYears: 3.5 });
    const badSeniority = DocumentPatchSchema.safeParse({ seniorityLevel: 'Principal' });
    const badEmail = DocumentPatchSchema.safeParse({ candidateEmail: 'not-an-email' });

    expect(badExp.success).toBe(false);
    expect(badFloat.success).toBe(false);
    expect(badSeniority.success).toBe(false);
    expect(badEmail.success).toBe(false);
  });
});

describe('mutations: buildDocumentPatchUpdate', () => {
  const baseDoc = {
    candidateName: 'Omar Khaled',
    currentTitle: 'Software Engineer',
    jobCategories: ['Software Engineering'],
    seniorityLevel: 'Mid Level',
    skills: ['TypeScript', 'React'],
    languages: ['English', 'Arabic'],
    summary: 'Full-stack engineer.',
    processingStatus: 'needs_review',
    needsReview: true,
    reviewReasons: ['missing_location'],
    editedFields: ['candidateName'],
  };

  it('appends deduplicated editedFields, transitions needs_review -> completed, and schedules re-embedding', () => {
    const now = new Date('2026-12-14T16:00:00.000Z');
    const parsed = DocumentPatchSchema.parse({
      candidateName: 'Omar Khaled',
      seniorityLevel: 'Senior',
      experienceYears: 7,
      skills: ['TypeScript', 'Rust', 'typescript'],
      needsReview: false,
    });

    const plan = buildDocumentPatchUpdate(baseDoc, parsed, now);

    expect(plan.shouldReembed).toBe(true);
    expect(plan.updateSet.updatedAt).toBe(now);
    expect(plan.updateSet.processingStatus).toBe('completed');
    expect(plan.updateSet.reviewReasons).toEqual([]);
    expect(plan.updateSet.skills).toEqual(['TypeScript', 'Rust']);
    expect(plan.updateSet.editedFields).toEqual([
      'candidateName',
      'seniorityLevel',
      'experienceYears',
      'skills',
      'needsReview',
    ]);
  });

  it('skips re-embedding when only identity, contact, or review status fields change', () => {
    const parsed = DocumentPatchSchema.parse({
      candidateName: 'Omar Khaled Updated',
      candidatePhone: '+20 100 000 0000',
      needsReview: true,
    });

    const plan = buildDocumentPatchUpdate(
      {
        ...baseDoc,
        processingStatus: 'completed',
        needsReview: false,
        reviewReasons: [],
      },
      parsed
    );

    expect(plan.shouldReembed).toBe(false);
    expect(plan.updateSet.processingStatus).toBe('needs_review');
  });
});

describe('mutations: executePermanentDelete', () => {
  it('deletes the storage binary and database row cleanly', async () => {
    const deleteStorageFile = vi.fn().mockResolvedValue(undefined);
    const deleteDbRow = vi.fn().mockResolvedValue(undefined);

    await executePermanentDelete(
      { id: 'doc-1', storageKey: 'originals/doc-1.pdf' },
      { deleteStorageFile, deleteDbRow }
    );

    expect(deleteStorageFile).toHaveBeenCalledWith('originals/doc-1.pdf');
    expect(deleteDbRow).toHaveBeenCalledWith('doc-1');
  });

  it('treats missing/404 storage objects as idempotent and still deletes the DB row', async () => {
    const deleteStorageFile = vi
      .fn()
      .mockRejectedValue(new Error('Storage delete failed: Object not found (404)'));
    const deleteDbRow = vi.fn().mockResolvedValue(undefined);

    await executePermanentDelete(
      { id: 'doc-2', storageKey: 'originals/doc-2.docx' },
      { deleteStorageFile, deleteDbRow }
    );

    expect(deleteDbRow).toHaveBeenCalledWith('doc-2');
  });

  it('aborts DB deletion when storage returns a non-404 error', async () => {
    const deleteStorageFile = vi
      .fn()
      .mockRejectedValue(new Error('Storage delete failed: Service unavailable'));
    const deleteDbRow = vi.fn().mockResolvedValue(undefined);

    await expect(
      executePermanentDelete(
        { id: 'doc-3', storageKey: 'originals/doc-3.doc' },
        { deleteStorageFile, deleteDbRow }
      )
    ).rejects.toThrow('Service unavailable');

    expect(deleteDbRow).not.toHaveBeenCalled();
  });
});
