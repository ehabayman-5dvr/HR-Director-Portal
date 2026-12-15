import { describe, expect, it } from 'vitest';
import {
  MAX_CV_FILE_BYTES,
  validateCvFileBuffer,
  validateCvFileClient,
} from '@/lib/file-validation';
import {
  buildCompositeEmbeddingText,
  normalizeAndEvaluateExtraction,
  type RawCvExtraction,
} from '@/lib/ai';
import { mergeExtractionWithEditedFields } from '@/lib/ingestion';
import { getRateLimitConfig, hashClientIp } from '@/lib/rate-limit';

function makeRawExtraction(overrides: Partial<RawCvExtraction> = {}): RawCvExtraction {
  return {
    candidate_name: 'Sara Ahmed',
    current_title: 'Senior Product Designer',
    is_student_or_intern: false,
    candidate_email: 'sara@example.com',
    candidate_phone: '+20 100 000 0000',
    job_categories: ['UI/UX Design'],
    seniority_level: 'Senior',
    experience_years: 7,
    skills: ['Figma', 'Design Systems'],
    languages: ['Arabic', 'English'],
    education: 'B.Sc. Computer Science',
    location: 'Cairo, Egypt',
    confidence: 0.92,
    needs_review: false,
    summary: 'Senior Product Designer with 7 years of experience.',
    ...overrides,
  };
}

describe('file-validation: magic bytes & 5 MB limits', () => {
  it('accepts valid PDF, DOCX, and DOC magic bytes within 5 MB', () => {
    const pdfBuf = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    const docxBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const docBuf = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]);

    expect(validateCvFileBuffer('Sara_CV.pdf', pdfBuf)).toMatchObject({
      ok: true,
      fileType: 'pdf',
      contentType: 'application/pdf',
    });
    expect(validateCvFileBuffer('Omar_CV.docx', docxBuf)).toMatchObject({
      ok: true,
      fileType: 'docx',
    });
    expect(validateCvFileBuffer('Legacy.doc', docBuf)).toMatchObject({
      ok: true,
      fileType: 'doc',
    });
  });

  it('rejects spoofed extension with mismatched magic bytes', () => {
    const exeBytes = Buffer.from('MZ\x90\x00\x03\x00\x00\x00');
    const result = validateCvFileBuffer('malware.pdf', exeBytes);
    expect(result.ok).toBe(false);
  });

  it('rejects empty files, unsupported extensions, and files exceeding 5 MB', () => {
    expect(validateCvFileBuffer('empty.pdf', Buffer.alloc(0)).ok).toBe(false);
    expect(validateCvFileBuffer('photo.png', Buffer.from([0x89, 0x50, 0x4e, 0x47])).ok).toBe(false);
    expect(
      validateCvFileClient({ name: 'huge.pdf', size: MAX_CV_FILE_BYTES + 1 }).ok
    ).toBe(false);

    const oversized = Buffer.alloc(MAX_CV_FILE_BYTES + 1);
    oversized.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    expect(validateCvFileBuffer('huge.pdf', oversized).ok).toBe(false);
  });
});

describe('ai: normalization & deterministic review_reasons gate', () => {
  it('passes complete graduated CV with no review flags', () => {
    const res = normalizeAndEvaluateExtraction(makeRawExtraction());
    expect(res.needs_review).toBe(false);
    expect(res.review_reasons).toEqual([]);
  });

  it('normalizes placeholder strings to null and strips them from arrays', () => {
    const res = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        candidate_name: '  N/A ',
        current_title: 'none',
        location: 'Not Specified',
        skills: ['React', 'N/A', '  ', 'react'],
        languages: ['English', 'unknown'],
      })
    );

    expect(res.candidate_name).toBeNull();
    expect(res.current_title).toBeNull();
    expect(res.location).toBeNull();
    expect(res.skills).toEqual(['React']);
    expect(res.languages).toEqual(['English']);
    expect(res.needs_review).toBe(true);
    expect(res.review_reasons).toEqual(
      expect.arrayContaining(['missing_name', 'missing_current_title', 'missing_location'])
    );
  });

  it('flags graduated/non-intern CVs missing current_title', () => {
    const res = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        current_title: null,
        is_student_or_intern: false,
        seniority_level: 'Junior',
      })
    );
    expect(res.needs_review).toBe(true);
    expect(res.review_reasons).toContain('missing_current_title');
  });

  it('exempts explicit students/interns from missing_current_title and allows 0 experience years', () => {
    const res = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        current_title: null,
        is_student_or_intern: true,
        seniority_level: 'Intern',
        experience_years: 0,
      })
    );
    expect(res.needs_review).toBe(false);
    expect(res.review_reasons).toEqual([]);
  });

  it('deterministically normalizes null experience_years to 0 for explicit students/interns', () => {
    const res = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        current_title: null,
        is_student_or_intern: true,
        seniority_level: 'Intern',
        experience_years: null,
      })
    );
    expect(res.experience_years).toBe(0);
    expect(res.needs_review).toBe(false);
    expect(res.review_reasons).toEqual([]);
  });

  it('normalizes :null punctuation artifacts to null and reports concrete missing_contact & missing_location reasons', () => {
    const res = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        candidate_email: ':null,',
        candidate_phone: ':null',
        location: ':null',
        confidence: 0.4,
        needs_review: true,
      })
    );

    expect(res.candidate_email).toBeNull();
    expect(res.candidate_phone).toBeNull();
    expect(res.location).toBeNull();
    expect(res.needs_review).toBe(true);
    expect(res.review_reasons).toEqual(['missing_contact', 'missing_location']);
  });

  it('requires at least one valid contact method and falls back to low_confidence only when all fields exist', () => {
    const noContact = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        candidate_email: 'not an email',
        candidate_phone: '   ',
        confidence: 0.65,
      })
    );
    expect(noContact.candidate_email).toBeNull();
    expect(noContact.needs_review).toBe(true);
    expect(noContact.review_reasons).toEqual(['missing_contact']);

    const lowConfOnly = normalizeAndEvaluateExtraction(
      makeRawExtraction({ confidence: 0.65 })
    );
    expect(lowConfOnly.needs_review).toBe(true);
    expect(lowConfOnly.review_reasons).toEqual(['low_confidence']);

    const emailOnly = normalizeAndEvaluateExtraction(
      makeRawExtraction({ candidate_phone: null })
    );
    expect(emailOnly.needs_review).toBe(false);
  });

  it('builds a clean career-only composite embedding string without candidate names', () => {
    const text = buildCompositeEmbeddingText({
      candidateName: 'Sara Ahmed',
      currentTitle: 'Senior Product Designer',
      jobCategories: ['UI/UX Design'],
      seniorityLevel: 'Senior',
      skills: ['Figma', 'N/A'],
      languages: ['Arabic', 'English'],
      summary: '9 years leading product design.',
    });
    expect(text).not.toContain('Sara Ahmed');
    expect(text).toContain('Title: Senior Product Designer');
    expect(text).toContain('Skills: Figma');
    expect(text).not.toContain('N/A');
  });
});

describe('ingestion: edited_fields preservation on retry', () => {
  it('keeps HR-edited fields while populating non-edited fields from AI', () => {
    const existing = {
      candidateName: 'Sara Ahmed',
      currentTitle: 'Principal Product Designer',
      candidateEmail: 'sara@example.com',
      candidatePhone: null,
      education: null,
      location: null,
      jobCategories: ['UI/UX Design'],
      seniorityLevel: 'Lead',
      experienceYears: 9,
      skills: ['Figma', 'Design Systems', 'Research'],
      languages: ['English'],
      summary: 'Old summary',
      needsReview: false,
      editedFields: ['currentTitle', 'skills'],
    };

    const aiExtracted = normalizeAndEvaluateExtraction(
      makeRawExtraction({
        current_title: null, // AI missed title, but HR already set Principal Product Designer
        skills: ['Sketch'],
        location: 'Cairo, Egypt',
        candidate_phone: '+20 100 000 0000',
      })
    );

    const merged = mergeExtractionWithEditedFields(existing, aiExtracted);

    expect(merged.currentTitle).toBe('Principal Product Designer');
    expect(merged.skills).toEqual(['Figma', 'Design Systems', 'Research']);
    expect(merged.location).toBe('Cairo, Egypt');
    expect(merged.candidatePhone).toBe('+20 100 000 0000');
    expect(merged.needsReview).toBe(false);
    expect(merged.reviewReasons).toEqual([]);
  });
});

describe('rate-limit: env config & salted HMAC IP hashing', () => {
  it('disables rate limiting when max or window is 0', () => {
    expect(getRateLimitConfig({ PUBLIC_UPLOAD_RATE_LIMIT_MAX: '0' }).enabled).toBe(false);
    expect(
      getRateLimitConfig({ PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES: '0' }).enabled
    ).toBe(false);
    expect(getRateLimitConfig({}).maxRequests).toBe(1);
    expect(getRateLimitConfig({}).windowMinutes).toBe(60);
  });

  it('hashes IP deterministically with secret salt without storing raw IP', () => {
    const hash1 = hashClientIp('192.168.1.42', 'secret-salt-1');
    const hash2 = hashClientIp('192.168.1.42', 'secret-salt-1');
    const hashDifferentSalt = hashClientIp('192.168.1.42', 'secret-salt-2');

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hashDifferentSalt);
    expect(hash1).not.toContain('192.168.1.42');
    expect(hash1).toHaveLength(64);
  });
});
