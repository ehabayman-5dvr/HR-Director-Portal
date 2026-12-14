export const SENIORITY_LEVELS = [
  'Intern',
  'Junior',
  'Mid Level',
  'Senior',
  'Lead',
] as const;

export const DOCUMENT_SORTS = ['newest', 'oldest', 'experience_desc'] as const;
export type DocumentSort = (typeof DOCUMENT_SORTS)[number];

export const UPLOADED_RANGES = ['today', '7d', '30d', '90d'] as const;
export type UploadedRange = (typeof UPLOADED_RANGES)[number];

export const PROCESSING_STATUSES = [
  'processing',
  'completed',
  'needs_review',
  'failed',
] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export const NOT_DETECTED_SENIORITY = 'Not detected' as const;
export const SENIORITY_FILTER_OPTIONS = [
  ...SENIORITY_LEVELS,
  NOT_DETECTED_SENIORITY,
] as const;

export interface DocumentSearchParams {
  q?: string;
  jobCategories: string[];
  seniority: string[];
  minExperience?: number;
  maxExperience?: number;
  skills: string[];
  status?: ProcessingStatus;
  uploadedRange?: UploadedRange;
  uploadedFrom?: Date;
  uploadedTo?: Date;
  sort: DocumentSort;
  page: number;
  limit: number;
}

export interface DashboardDocumentItem {
  id: string;
  fileName: string;
  fileType: string;
  source: string;
  candidateName: string | null;
  currentTitle: string | null;
  jobCategories: string[];
  seniorityLevel: string | null;
  experienceYears: number | null;
  skills: string[];
  languages: string[];
  summary: string | null;
  processingStatus: string;
  errorMessage: string | null;
  confidence: number | null;
  needsReview: boolean;
  reviewReasons: string[];
  uploadedAt: Date;
}

export interface DashboardStats {
  totalCount: number;
  newTodayCount: number;
  needsReviewCount: number;
}

export interface FilterFacets {
  jobCategories: string[];
  skills: string[];
}

export interface DocumentSearchResult {
  items: DashboardDocumentItem[];
  total: number;
  page: number;
  limit: number;
  mode: 'sql' | 'semantic';
  searchWarning?: string;
}
