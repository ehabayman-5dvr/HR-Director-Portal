import {
  pgTable,
  uuid,
  text,
  bigint,
  integer,
  real,
  boolean,
  jsonb,
  timestamp,
  vector,
  index,
} from 'drizzle-orm/pg-core';

// Invite-only whitelist for Google OAuth (lives in public schema for clean pg_dump portability)
export const allowedUsers = pgTable('allowed_users', {
  email: text('email').primaryKey(),
  role: text('role').notNull().default('hr_user'), // 'admin' | 'hr_user'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Hashed-IP sliding-window rate limiter for public Careers uploads (no raw IP PII stored)
export const publicUploadRateLimits = pgTable(
  'public_upload_rate_limits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ipHash: text('ip_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_rate_limits_ip_created').on(table.ipHash, table.createdAt.desc()),
  ]
);

// Core documents table
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uploadedByEmail: text('uploaded_by_email').notNull(), // HR email or 'public:careers' (decoupled from auth.users)
    source: text('source').notNull().default('hr_dashboard'), // 'careers_page' | 'hr_dashboard'
    fileName: text('file_name').notNull(),
    fileType: text('file_type').notNull(), // 'pdf' | 'doc' | 'docx'
    fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }).notNull(), // <= 5242880 (5 MB)
    storageKey: text('storage_key').notNull(), // Relative path: e.g. 'originals/uuid.pdf'

    // Processing State Machine: 'processing' | 'completed' | 'needs_review' | 'failed'
    processingStatus: text('processing_status').notNull().default('processing'),
    errorMessage: text('error_message'),

    // Extracted & User-Editable Candidate Identity & Contact
    candidateName: text('candidate_name'),
    currentTitle: text('current_title'),
    candidateEmail: text('candidate_email'),
    candidatePhone: text('candidate_phone'),
    education: text('education'),
    location: text('location'),

    // Extracted & User-Editable Structured Metadata
    jobCategories: text('job_categories').array().notNull().default([]),
    seniorityLevel: text('seniority_level'),
    experienceYears: integer('experience_years'),
    skills: text('skills').array().notNull().default([]),
    languages: text('languages').array().notNull().default([]),
    summary: text('summary'),
    confidence: real('confidence'),
    needsReview: boolean('needs_review').notNull().default(false),
    reviewReasons: text('review_reasons').array().notNull().default([]),
    editedFields: text('edited_fields').array().notNull().default([]),
    rawExtraction: jsonb('raw_extraction'),

    // Semantic Search Vector (locked to 1536 dimensions)
    summaryEmbedding: vector('summary_embedding', { dimensions: 1536 }),

    // Timestamps
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_documents_job_categories').using('gin', table.jobCategories),
    index('idx_documents_skills').using('gin', table.skills),
    index('idx_documents_seniority').on(table.seniorityLevel),
    index('idx_documents_experience').on(table.experienceYears),
    index('idx_documents_status').on(table.processingStatus),
    index('idx_documents_uploaded_at').on(table.uploadedAt.desc()),
    index('idx_documents_embedding').using('hnsw', table.summaryEmbedding.op('vector_cosine_ops')),
  ]
);

export type AllowedUser = typeof allowedUsers.$inferSelect;
export type DocumentRecord = typeof documents.$inferSelect;
export type NewDocumentRecord = typeof documents.$inferInsert;
