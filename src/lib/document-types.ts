export interface CvDetailDocument {
  id: string;
  uploadedByEmail: string;
  source: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  processingStatus: string;
  errorMessage: string | null;
  candidateName: string | null;
  currentTitle: string | null;
  candidateEmail: string | null;
  candidatePhone: string | null;
  education: string | null;
  location: string | null;
  jobCategories: string[];
  seniorityLevel: string | null;
  experienceYears: number | null;
  skills: string[];
  languages: string[];
  summary: string | null;
  confidence: number | null;
  needsReview: boolean;
  reviewReasons: string[];
  editedFields: string[];
  uploadedAt: string;
  updatedAt: string;
}

export interface CvNeighborNavigation {
  prevId: string | null;
  nextId: string | null;
  index: number;
  total: number;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
