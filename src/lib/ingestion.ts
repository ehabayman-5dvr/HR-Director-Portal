import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { documents, type DocumentRecord } from '@/db/schema';
import {
  buildCompositeEmbeddingText,
  embedText,
  evaluateReviewGate,
  extractCvMetadata,
  type CvExtractionResult,
  type ReviewReason,
  type SeniorityLevel,
} from '@/lib/ai';
import type { SupportedFileType } from '@/lib/file-validation';
import { downloadFileBuffer } from '@/lib/storage';

export const EDITABLE_DOCUMENT_FIELDS = [
  'candidateName',
  'currentTitle',
  'candidateEmail',
  'candidatePhone',
  'education',
  'location',
  'jobCategories',
  'seniorityLevel',
  'experienceYears',
  'skills',
  'languages',
  'summary',
  'needsReview',
] as const;

export type EditableDocumentField = (typeof EDITABLE_DOCUMENT_FIELDS)[number];

export interface MergedDocumentMetadata {
  candidateName: string | null;
  currentTitle: string | null;
  candidateEmail: string | null;
  candidatePhone: string | null;
  education: string | null;
  location: string | null;
  jobCategories: string[];
  seniorityLevel: SeniorityLevel | null;
  experienceYears: number | null;
  skills: string[];
  languages: string[];
  summary: string;
  confidence: number;
  needsReview: boolean;
  reviewReasons: ReviewReason[];
}

function asSeniorityLevel(value: string | null | undefined): SeniorityLevel | null {
  if (
    value === 'Intern' ||
    value === 'Junior' ||
    value === 'Mid Level' ||
    value === 'Senior' ||
    value === 'Lead'
  ) {
    return value;
  }
  return null;
}

/**
 * Merges newly extracted AI metadata into an existing document record while
 * preserving every field explicitly edited by HR (listed in `existing.editedFields`).
 */
export function mergeExtractionWithEditedFields(
  existing: Pick<
    DocumentRecord,
    | 'candidateName'
    | 'currentTitle'
    | 'candidateEmail'
    | 'candidatePhone'
    | 'education'
    | 'location'
    | 'jobCategories'
    | 'seniorityLevel'
    | 'experienceYears'
    | 'skills'
    | 'languages'
    | 'summary'
    | 'needsReview'
    | 'editedFields'
  >,
  extracted: CvExtractionResult
): MergedDocumentMetadata {
  const edited = new Set(existing.editedFields ?? []);

  const candidateName = edited.has('candidateName')
    ? existing.candidateName
    : extracted.candidate_name;
  const currentTitle = edited.has('currentTitle')
    ? existing.currentTitle
    : extracted.current_title;
  const candidateEmail = edited.has('candidateEmail')
    ? existing.candidateEmail
    : extracted.candidate_email;
  const candidatePhone = edited.has('candidatePhone')
    ? existing.candidatePhone
    : extracted.candidate_phone;
  const education = edited.has('education') ? existing.education : extracted.education;
  const location = edited.has('location') ? existing.location : extracted.location;
  const jobCategories = edited.has('jobCategories')
    ? existing.jobCategories
    : extracted.job_categories;
  const seniorityLevel = edited.has('seniorityLevel')
    ? asSeniorityLevel(existing.seniorityLevel)
    : extracted.seniority_level;
  const experienceYears = edited.has('experienceYears')
    ? existing.experienceYears
    : extracted.experience_years;
  const skills = edited.has('skills') ? existing.skills : extracted.skills;
  const languages = edited.has('languages') ? existing.languages : extracted.languages;
  const summary = edited.has('summary') ? (existing.summary ?? '') : extracted.summary;

  const gate = evaluateReviewGate({
    candidate_name: candidateName,
    current_title: currentTitle,
    is_student_or_intern: extracted.is_student_or_intern,
    candidate_email: candidateEmail,
    candidate_phone: candidatePhone,
    job_categories: jobCategories,
    seniority_level: seniorityLevel,
    experience_years: experienceYears,
    location,
    confidence: extracted.confidence,
    needs_review: extracted.review_reasons.includes('model_flagged'),
  });

  const reviewReasons = extracted.review_reasons.includes('unreadable_text')
    ? (['unreadable_text', ...gate.review_reasons] as ReviewReason[])
    : gate.review_reasons;

  const needsReview = edited.has('needsReview')
    ? existing.needsReview
    : reviewReasons.length > 0;

  return {
    candidateName,
    currentTitle,
    candidateEmail,
    candidatePhone,
    education,
    location,
    jobCategories,
    seniorityLevel,
    experienceYears,
    skills,
    languages,
    summary,
    confidence: extracted.confidence,
    needsReview,
    reviewReasons: needsReview ? reviewReasons : [],
  };
}

function formatErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : 'Unexpected processing error.';
  return message.slice(0, 500);
}

/**
 * Runs inside Next.js `after()` (or manual Retry) to download the original file,
 * extract metadata via `src/lib/ai.ts`, generate the 1536-dim composite embedding,
 * and persist results while preserving manual HR edits.
 */
export async function processDocument(documentId: string): Promise<void> {
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);

  const doc = rows[0];
  if (!doc) {
    return;
  }

  try {
    const fileType = doc.fileType as SupportedFileType;
    const buffer = await downloadFileBuffer(doc.storageKey);
    const extracted = await extractCvMetadata(buffer, doc.fileName, fileType);
    const merged = mergeExtractionWithEditedFields(doc, extracted);

    const compositeText = buildCompositeEmbeddingText({
      candidateName: merged.candidateName,
      currentTitle: merged.currentTitle,
      jobCategories: merged.jobCategories,
      seniorityLevel: merged.seniorityLevel,
      skills: merged.skills,
      languages: merged.languages,
      summary: merged.summary,
    });

    const summaryEmbedding = compositeText ? await embedText(compositeText) : null;

    await db
      .update(documents)
      .set({
        candidateName: merged.candidateName,
        currentTitle: merged.currentTitle,
        candidateEmail: merged.candidateEmail,
        candidatePhone: merged.candidatePhone,
        education: merged.education,
        location: merged.location,
        jobCategories: merged.jobCategories,
        seniorityLevel: merged.seniorityLevel,
        experienceYears: merged.experienceYears,
        skills: merged.skills,
        languages: merged.languages,
        summary: merged.summary,
        confidence: merged.confidence,
        needsReview: merged.needsReview,
        reviewReasons: merged.reviewReasons,
        rawExtraction: extracted,
        summaryEmbedding,
        processingStatus: merged.needsReview ? 'needs_review' : 'completed',
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, documentId));
  } catch (err) {
    console.error(`[ingestion] Failed to process document ${documentId}:`, err);
    await db
      .update(documents)
      .set({
        processingStatus: 'failed',
        errorMessage: formatErrorMessage(err),
        updatedAt: new Date(),
      })
      .where(eq(documents.id, documentId));
  }
}
