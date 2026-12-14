import { z } from 'zod';
import { SENIORITY_LEVELS } from '@/lib/search-types';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const nullableShortString = (maxLength: number) =>
  z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length <= maxLength, {
      message: `Must be ${maxLength} characters or fewer.`,
    })
    .transform((value) => (value.length === 0 ? null : value))
    .nullable();

const nullableEmailSchema = z
  .string()
  .transform((value) => value.trim())
  .refine((value) => value.length <= 200, {
    message: 'Email must be 200 characters or fewer.',
  })
  .refine((value) => value.length === 0 || EMAIL_REGEX.test(value), {
    message: 'Please enter a valid email address.',
  })
  .transform((value) => (value.length === 0 ? null : value))
  .nullable();

const stringArrayField = (maxItemLength: number, maxItems: number) =>
  z.array(z.string().trim().max(maxItemLength)).max(maxItems);

export const DocumentPatchSchema = z
  .object({
    candidateName: nullableShortString(200),
    currentTitle: nullableShortString(200),
    candidateEmail: nullableEmailSchema,
    candidatePhone: nullableShortString(60),
    education: nullableShortString(300),
    location: nullableShortString(200),
    jobCategories: stringArrayField(100, 20),
    seniorityLevel: z.enum(SENIORITY_LEVELS).nullable(),
    experienceYears: z.number().int().min(0).max(80).nullable(),
    skills: stringArrayField(100, 100),
    languages: stringArrayField(60, 30),
    summary: nullableShortString(4000),
    needsReview: z.boolean(),
  })
  .partial();

export type DocumentPatchInput = z.infer<typeof DocumentPatchSchema>;

export const EMBEDDING_FIELDS = new Set<keyof DocumentPatchInput>([
  'candidateName',
  'currentTitle',
  'jobCategories',
  'seniorityLevel',
  'skills',
  'languages',
  'summary',
]);

function normalizeUniqueStringArray(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }

  return out;
}

export interface ExistingDocumentForPatch {
  candidateName: string | null;
  currentTitle: string | null;
  jobCategories: string[];
  seniorityLevel: string | null;
  skills: string[];
  languages: string[];
  summary: string | null;
  processingStatus: string;
  needsReview: boolean;
  reviewReasons: string[];
  editedFields: string[];
}

export interface DocumentPatchUpdatePlan {
  updateSet: Record<string, unknown>;
  shouldReembed: boolean;
  mergedForEmbedding: {
    candidateName: string | null;
    currentTitle: string | null;
    jobCategories: string[];
    seniorityLevel: string | null;
    skills: string[];
    languages: string[];
    summary: string | null;
  };
}

/**
 * Computes the Drizzle update set, deduplicated `editedFields` tracking,
 * `needs_review` <-> `completed` status synchronization, and whether background
 * re-embedding should run after persisting HR edits.
 */
export function buildDocumentPatchUpdate(
  existing: ExistingDocumentForPatch,
  patch: DocumentPatchInput,
  now = new Date()
): DocumentPatchUpdatePlan {
  const updateSet: Record<string, unknown> = {
    updatedAt: now,
  };

  const touchedFields: string[] = [];
  let shouldReembed = false;

  const setIfDefined = <K extends keyof DocumentPatchInput>(
    key: K,
    value: DocumentPatchInput[K] | undefined
  ) => {
    if (value === undefined) return;
    updateSet[key] = value;
    touchedFields.push(key);
    if (EMBEDDING_FIELDS.has(key)) {
      shouldReembed = true;
    }
  };

  setIfDefined('candidateName', patch.candidateName);
  setIfDefined('currentTitle', patch.currentTitle);
  setIfDefined('candidateEmail', patch.candidateEmail);
  setIfDefined('candidatePhone', patch.candidatePhone);
  setIfDefined('education', patch.education);
  setIfDefined('location', patch.location);
  setIfDefined('seniorityLevel', patch.seniorityLevel);
  setIfDefined('experienceYears', patch.experienceYears);
  setIfDefined('summary', patch.summary);

  const normalizedJobCategories =
    patch.jobCategories !== undefined
      ? normalizeUniqueStringArray(patch.jobCategories)
      : undefined;
  setIfDefined('jobCategories', normalizedJobCategories);

  const normalizedSkills =
    patch.skills !== undefined ? normalizeUniqueStringArray(patch.skills) : undefined;
  setIfDefined('skills', normalizedSkills);

  const normalizedLanguages =
    patch.languages !== undefined
      ? normalizeUniqueStringArray(patch.languages)
      : undefined;
  setIfDefined('languages', normalizedLanguages);

  if (patch.needsReview !== undefined) {
    setIfDefined('needsReview', patch.needsReview);
    if (patch.needsReview === false && existing.processingStatus === 'needs_review') {
      updateSet.processingStatus = 'completed';
      updateSet.reviewReasons = [];
    } else if (patch.needsReview === true && existing.processingStatus === 'completed') {
      updateSet.processingStatus = 'needs_review';
    }
  }

  const editedFieldsSet = new Set(existing.editedFields);
  for (const field of touchedFields) {
    editedFieldsSet.add(field);
  }
  updateSet.editedFields = Array.from(editedFieldsSet);

  const mergedForEmbedding = {
    candidateName:
      patch.candidateName !== undefined ? patch.candidateName : existing.candidateName,
    currentTitle:
      patch.currentTitle !== undefined ? patch.currentTitle : existing.currentTitle,
    jobCategories: normalizedJobCategories ?? existing.jobCategories,
    seniorityLevel:
      patch.seniorityLevel !== undefined ? patch.seniorityLevel : existing.seniorityLevel,
    skills: normalizedSkills ?? existing.skills,
    languages: normalizedLanguages ?? existing.languages,
    summary: patch.summary !== undefined ? patch.summary : existing.summary,
  };

  return {
    updateSet,
    shouldReembed,
    mergedForEmbedding,
  };
}

/**
 * Permanently deletes the private storage object (treating missing/404 objects
 * as idempotent) before deleting the PostgreSQL row.
 */
export async function executePermanentDelete(
  doc: { id: string; storageKey: string },
  deps: {
    deleteStorageFile: (storageKey: string) => Promise<void>;
    deleteDbRow: (id: string) => Promise<void>;
  }
): Promise<void> {
  try {
    await deps.deleteStorageFile(doc.storageKey);
  } catch (err) {
    const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (!message.includes('not found') && !message.includes('404')) {
      throw err;
    }
  }

  await deps.deleteDbRow(doc.id);
}
