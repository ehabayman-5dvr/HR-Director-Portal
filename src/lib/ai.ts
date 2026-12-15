import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';
import { extractWordDocumentText } from '@/lib/cv-text-extractor';
import type { SupportedFileType } from '@/lib/file-validation';

export const SENIORITY_LEVELS = ['Intern', 'Junior', 'Mid Level', 'Senior', 'Lead'] as const;
export type SeniorityLevel = (typeof SENIORITY_LEVELS)[number];

export type ReviewReason =
  | 'model_flagged'
  | 'low_confidence'
  | 'missing_name'
  | 'missing_current_title'
  | 'missing_contact'
  | 'missing_location'
  | 'missing_experience'
  | 'missing_category'
  | 'unreadable_text';

export const CvExtractionSchema = z.object({
  candidate_name: z.string().nullable(),
  current_title: z.string().nullable(),
  is_student_or_intern: z.boolean(),
  candidate_email: z.string().nullable(),
  candidate_phone: z.string().nullable(),
  job_categories: z.array(z.string()),
  seniority_level: z.enum(SENIORITY_LEVELS).nullable(),
  experience_years: z.number().int().nullable(),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  education: z.string().nullable(),
  location: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  needs_review: z.boolean(),
  summary: z.string(),
});

export type RawCvExtraction = z.infer<typeof CvExtractionSchema>;

export type CvExtractionResult = RawCvExtraction & {
  review_reasons: ReviewReason[];
};

export interface AIProvider {
  extractCvMetadata(
    fileBuffer: Buffer,
    fileName: string,
    fileType: SupportedFileType
  ): Promise<CvExtractionResult>;
  embedText(text: string): Promise<number[]>;
}

const PLACEHOLDER_VALUES = new Set([
  'n/a',
  'na',
  'none',
  'null',
  'not specified',
  'not provided',
  'not available',
  'unknown',
  'unspecified',
  'missing',
  'not listed',
  'not found',
  '-',
  '--',
  '—',
]);

export function normalizeNullableString(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const stripped = trimmed
    .replace(/^[\s:;,.\-—'"`]+|[\s:;,.\-—'"`]+$/g, '')
    .toLowerCase();
  if (!trimmed || !stripped || PLACEHOLDER_VALUES.has(stripped)) {
    return null;
  }
  return trimmed;
}

export function normalizeEmailField(value: string | null | undefined): string | null {
  const clean = normalizeNullableString(value);
  if (!clean) {
    return null;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : null;
}

export function normalizePhoneField(value: string | null | undefined): string | null {
  const clean = normalizeNullableString(value);
  if (!clean) {
    return null;
  }
  const digitCount = clean.match(/\d/g)?.length ?? 0;
  return digitCount >= 6 ? clean : null;
}

export function normalizeStringArray(values: readonly string[] | null | undefined): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const item of values) {
    const clean = normalizeNullableString(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(clean);
  }

  return normalized;
}

export interface ReviewGateInput {
  candidate_name: string | null;
  current_title: string | null;
  is_student_or_intern: boolean;
  candidate_email: string | null;
  candidate_phone: string | null;
  job_categories: string[];
  seniority_level: SeniorityLevel | null;
  experience_years: number | null;
  location: string | null;
  confidence: number;
  needs_review: boolean;
}

/**
 * Deterministic backend review gate.
 * Explicit students/undergrads/interns are exempt from missing_current_title;
 * graduated/non-intern candidates missing current_title are flagged for review.
 */
export function evaluateReviewGate(input: ReviewGateInput): {
  needs_review: boolean;
  review_reasons: ReviewReason[];
} {
  const isStudentOrIntern =
    input.is_student_or_intern || input.seniority_level === 'Intern';
  const hasContact = Boolean(input.candidate_email || input.candidate_phone);

  const reasons: ReviewReason[] = [];
  if (!input.candidate_name) reasons.push('missing_name');
  if (!input.current_title && !isStudentOrIntern) reasons.push('missing_current_title');
  if (!hasContact) reasons.push('missing_contact');
  if (!input.location) reasons.push('missing_location');
  if (input.experience_years === null) reasons.push('missing_experience');
  if (input.job_categories.length === 0) reasons.push('missing_category');

  // Only fall back to generic confidence/model flags when no concrete missing-field reason explains the review
  if (reasons.length === 0) {
    if (input.confidence < 0.7) {
      reasons.push('low_confidence');
    } else if (input.needs_review) {
      reasons.push('model_flagged');
    }
  }

  return {
    needs_review: reasons.length > 0,
    review_reasons: reasons,
  };
}

export function normalizeAndEvaluateExtraction(raw: RawCvExtraction): CvExtractionResult {
  const candidate_name = normalizeNullableString(raw.candidate_name);
  const current_title = normalizeNullableString(raw.current_title);
  const candidate_email = normalizeEmailField(raw.candidate_email);
  const candidate_phone = normalizePhoneField(raw.candidate_phone);
  const education = normalizeNullableString(raw.education);
  const location = normalizeNullableString(raw.location);
  const summary = normalizeNullableString(raw.summary) ?? '';
  const job_categories = normalizeStringArray(raw.job_categories);
  const skills = normalizeStringArray(raw.skills);
  const languages = normalizeStringArray(raw.languages);
  const isStudentOrIntern =
    Boolean(raw.is_student_or_intern) || raw.seniority_level === 'Intern';
  let experience_years =
    typeof raw.experience_years === 'number' && Number.isFinite(raw.experience_years) && raw.experience_years >= 0
      ? Math.trunc(raw.experience_years)
      : null;
  if (experience_years === null && isStudentOrIntern) {
    experience_years = 0;
  }
  const confidence = Math.max(0, Math.min(1, Number.isFinite(raw.confidence) ? raw.confidence : 0));

  const gate = evaluateReviewGate({
    candidate_name,
    current_title,
    is_student_or_intern: isStudentOrIntern,
    candidate_email,
    candidate_phone,
    job_categories,
    seniority_level: raw.seniority_level,
    experience_years,
    location,
    confidence,
    needs_review: Boolean(raw.needs_review),
  });

  return {
    candidate_name,
    current_title,
    is_student_or_intern: isStudentOrIntern,
    candidate_email,
    candidate_phone,
    job_categories,
    seniority_level: raw.seniority_level,
    experience_years,
    skills,
    languages,
    education,
    location,
    confidence,
    needs_review: gate.needs_review,
    review_reasons: gate.review_reasons,
    summary,
  };
}

export function buildCompositeEmbeddingText(fields: {
  candidateName?: string | null;
  currentTitle?: string | null;
  jobCategories?: readonly string[];
  seniorityLevel?: string | null;
  skills?: readonly string[];
  languages?: readonly string[];
  summary?: string | null;
}): string {
  const parts: string[] = [];

  // Exclude candidateName from embeddings so identity stays SQL-exact and semantic vectors remain strictly career-focused.
  const title = normalizeNullableString(fields.currentTitle);
  if (title) parts.push(`Title: ${title}`);

  const categories = normalizeStringArray(fields.jobCategories);
  if (categories.length > 0) parts.push(`Categories: ${categories.join(', ')}`);

  const seniority = normalizeNullableString(fields.seniorityLevel);
  if (seniority) parts.push(`Seniority: ${seniority}`);

  const skills = normalizeStringArray(fields.skills);
  if (skills.length > 0) parts.push(`Skills: ${skills.join(', ')}`);

  const languages = normalizeStringArray(fields.languages);
  if (languages.length > 0) parts.push(`Languages: ${languages.join(', ')}`);

  const summary = normalizeNullableString(fields.summary);
  if (summary) parts.push(`Summary: ${summary}`);

  return parts.join('\n').trim();
}

const SYSTEM_EXTRACTION_PROMPT = [
  'Extract structured candidate metadata from the attached CV. Support English, Arabic, and mixed-language CVs.',
  'Never invent or guess missing information: if a field is not clearly stated, return null (or [] for arrays). Never output placeholder strings like "N/A", "none", or "not specified".',
  "Write summary as a concise 2–3 sentence English profile capturing the candidate's core role, domain focus, and concrete deliverables or platforms strictly evidenced by the CV's experience and listed tools (e.g., naming the canonical domain of explicitly listed tools such as AR/XR experiences or social AR effects when those tools appear in the CV, without ever inventing employers, projects, metrics, or skills not supported by the CV).",
  'Set is_student_or_intern to true ONLY if the candidate is clearly a current student, undergraduate, fresh student without full-time work history, or explicitly seeking/holding an internship.',
  'For explicit students, undergraduates, or interns with no prior full-time employment history, set experience_years to 0.',
  'Grade confidence strictly from 0.0 to 1.0:',
  '- 0.85 to 1.00: Clear candidate_name, current_title (or explicit student/intern status), at least one contact method (candidate_email or candidate_phone), location, explicit roles, clear dates, and clear skills.',
  '- 0.60 to 0.84: All required identity/contact fields (candidate_name, current_title for non-students/non-interns, email or phone, location) are present, with minor inference needed for seniority or ongoing "Present" roles.',
  '- Below 0.60: Any required identity/contact field (candidate_name, current_title for graduated/non-intern candidates, both email & phone missing, or location) is missing, or dates/text are unclear or blurry.',
].join(' ');

let openAIClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openAIClient) {
    return openAIClient;
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY environment variable is not set.');
  }
  openAIClient = new OpenAI({ apiKey });
  return openAIClient;
}

const openAIProvider: AIProvider = {
  async extractCvMetadata(fileBuffer, fileName, fileType) {
    const client = getOpenAIClient();
    const model = process.env.OPENAI_EXTRACTION_MODEL?.trim() || 'gpt-6-luna';

    let userContent: OpenAI.Chat.Completions.ChatCompletionContentPart[];

    if (fileType === 'pdf') {
      const base64Pdf = fileBuffer.toString('base64');
      userContent = [
        {
          type: 'file',
          file: {
            filename: fileName,
            file_data: `data:application/pdf;base64,${base64Pdf}`,
          },
        },
      ];
    } else {
      const extractedText = await extractWordDocumentText(fileBuffer, fileType);
      if (!extractedText) {
        return {
          candidate_name: null,
          current_title: null,
          is_student_or_intern: false,
          candidate_email: null,
          candidate_phone: null,
          job_categories: [],
          seniority_level: null,
          experience_years: null,
          skills: [],
          languages: [],
          education: null,
          location: null,
          confidence: 0,
          needs_review: true,
          review_reasons: ['unreadable_text'],
          summary: '',
        };
      }
      userContent = [
        {
          type: 'text',
          text: `Filename: ${fileName}\n\nCV Content:\n${extractedText}`,
        },
      ];
    }

    const response = await client.beta.chat.completions.parse({
      model,
      messages: [
        { role: 'system', content: SYSTEM_EXTRACTION_PROMPT },
        { role: 'user', content: userContent },
      ],
      response_format: zodResponseFormat(CvExtractionSchema, 'cv_extraction'),
    });

    const parsed = response.choices[0]?.message?.parsed;
    if (!parsed) {
      throw new Error('Failed to parse structured CV metadata from OpenAI response.');
    }

    return normalizeAndEvaluateExtraction(parsed);
  },

  async embedText(text) {
    const clean = text.trim();
    if (!clean) {
      throw new Error('Cannot generate embedding for empty text.');
    }

    const client = getOpenAIClient();
    const model = process.env.OPENAI_EMBEDDING_MODEL?.trim() || 'text-embedding-3-large';

    const response = await client.embeddings.create({
      model,
      input: clean,
      dimensions: 1536,
    });

    const embedding = response.data[0]?.embedding;
    if (!embedding) {
      throw new Error('OpenAI embeddings response returned no vector.');
    }

    return embedding;
  },
};

// Active provider registry — swap/extend here without changing callers.
const activeProvider: AIProvider = openAIProvider;

export const extractCvMetadata = (
  fileBuffer: Buffer,
  fileName: string,
  fileType: SupportedFileType
) => activeProvider.extractCvMetadata(fileBuffer, fileName, fileType);

export const embedText = (text: string) => activeProvider.embedText(text);
