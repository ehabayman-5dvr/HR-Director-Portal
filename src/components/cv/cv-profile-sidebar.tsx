'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Download,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  formatRelativeDate,
  formatReviewReason,
  getAvatarColor,
} from '@/components/dashboard/status-badge';
import type { CvDetailDocument } from '@/lib/document-types';
import { getInitials } from '@/lib/utils';

interface CvProfileSidebarProps {
  document: CvDetailDocument;
  isLoadingDownload: boolean;
  isReanalyzing?: boolean;
  reanalyzeError?: string | null;
  onDownload: () => void;
  onEditTags?: () => void;
  onReanalyze?: () => void;
  onDelete?: () => void;
}

function formatExperienceValue(years: number | null): string {
  if (years === null || years === undefined) {
    return 'Not detected';
  }
  if (years === 1) return '1 year';
  return `${years} years`;
}

export function CvProfileSidebar({
  document,
  isLoadingDownload,
  isReanalyzing = false,
  reanalyzeError,
  onDownload,
  onEditTags,
  onReanalyze,
  onDelete,
}: CvProfileSidebarProps) {
  const displayName = document.candidateName?.trim() || document.fileName;
  const initials = getInitials(displayName);
  const avatarBg = getAvatarColor(displayName);
  const uploaded = formatRelativeDate(document.uploadedAt);
  const sourceLabel =
    document.source === 'careers_page' ? 'via Careers page' : 'via HR Dashboard';
  const confidencePct =
    typeof document.confidence === 'number'
      ? Math.round(document.confidence * 100)
      : null;
  const hasHumanEdits = document.editedFields.length > 0;
  const showProcessingBanner =
    isReanalyzing || document.processingStatus === 'processing';
  const showReviewBanner =
    !showProcessingBanner &&
    (document.needsReview || document.processingStatus === 'needs_review');
  const showFailedBanner =
    !showProcessingBanner && document.processingStatus === 'failed';

  return (
    <aside className="flex w-full flex-1 basis-[360px] flex-col gap-5 border-b border-[var(--b)] px-6 py-7 sm:px-8 lg:max-w-[440px] lg:border-b-0 lg:border-r lg:pb-10">
      {/* Candidate Header */}
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid h-[60px] w-[60px] flex-none place-items-center rounded-[18px] text-xl font-bold text-white shadow-sm"
          style={{ backgroundColor: avatarBg }}
        >
          {initials}
        </span>
        <div className="min-w-0">
          <h1 className="break-words font-[family-name:var(--font-display)] text-2xl font-bold tracking-[-0.025em] text-[var(--t)]">
            {displayName}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--t2)]">
            {document.currentTitle?.trim() || 'Title not detected'}
          </p>
        </div>
      </div>

      {/* Inline Processing / Review / Error Callout */}
      {showProcessingBanner ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--b2)] bg-[var(--s2)] px-4 py-3 text-xs text-[var(--t2)]"
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--t)]">
            <Loader2 className="h-4 w-4 flex-none animate-spin text-[var(--br)]" aria-hidden="true" />
            <span>Re-analyzing CV with AI...</span>
          </div>
          <p className="mt-1 text-[11px]">
            Updating untouched fields &amp; search embeddings while preserving your manual HR edits.
          </p>
        </div>
      ) : null}

      {reanalyzeError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--dg)]/30 bg-[var(--dg-bg)] px-4 py-3 text-xs text-[var(--dg)]"
        >
          {reanalyzeError}
        </div>
      ) : null}

      {showReviewBanner ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--warn)]/30 bg-[var(--warn-bg)] px-4 py-3 text-xs text-[var(--warn)]"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 flex-none" aria-hidden="true" />
            <span>Needs HR verification</span>
          </div>
          {document.reviewReasons.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {document.reviewReasons.map((reason) => (
                <span
                  key={reason}
                  className="rounded-md bg-[var(--s)]/70 px-2 py-0.5 text-[11px] font-medium text-[var(--warn)]"
                >
                  {formatReviewReason(reason)}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[11px] opacity-90">
              Review extracted fields and confirm once verified.
            </p>
          )}
        </div>
      ) : null}

      {showFailedBanner ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--dg)]/30 bg-[var(--dg-bg)] px-4 py-3 text-xs text-[var(--dg)]"
        >
          <div className="flex items-center gap-2 font-semibold">
            <XCircle className="h-4 w-4 flex-none" aria-hidden="true" />
            <span>AI extraction failed</span>
          </div>
          <p className="mt-1 text-[11px] opacity-90">
            {document.errorMessage?.trim() ||
              'Unable to extract structured fields automatically. Download the original file or enter metadata manually.'}
          </p>
        </div>
      ) : null}

      {/* Primary Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onDownload}
          disabled={isLoadingDownload}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[var(--btn)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--btn-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoadingDownload ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          Download CV
        </button>

        <button
          type="button"
          onClick={onEditTags}
          disabled={!onEditTags || showProcessingBanner}
          title={onEditTags ? 'Edit extracted tags and candidate details' : 'Available in next step'}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[var(--b)] bg-[var(--s)] px-3.5 text-sm font-semibold text-[var(--t)] transition hover:border-[var(--b2)] hover:bg-[var(--s2)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit Tags
        </button>

        {onReanalyze ? (
          <button
            type="button"
            onClick={onReanalyze}
            disabled={showProcessingBanner}
            title="Re-run AI extraction & embeddings while keeping manual HR edits"
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[var(--b)] bg-[var(--s)] px-3.5 text-sm font-semibold text-[var(--t)] transition hover:border-[var(--b2)] hover:bg-[var(--s2)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw
              className={`h-4 w-4 ${showProcessingBanner ? 'animate-spin text-[var(--br)]' : ''}`}
              aria-hidden="true"
            />
            {showProcessingBanner ? 'Analyzing...' : 'Re-analyze'}
          </button>
        ) : null}

        <button
          type="button"
          onClick={onDelete}
          disabled={!onDelete || showProcessingBanner}
          aria-label="Delete CV"
          title={onDelete ? 'Permanently delete this CV' : 'Available in next step'}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--b)] bg-[var(--s)] px-3.5 text-sm font-semibold text-[var(--dg)] transition hover:border-[var(--dg)]/40 hover:bg-[var(--dg-bg)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </button>
      </div>

      {/* 2x2 Facts Grid matching CVView.dc.html */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Specialization
          </div>
          <div className="mt-2 font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-[var(--t)]">
            {document.jobCategories.length > 0
              ? document.jobCategories[0]
              : 'Not detected'}
          </div>
          {document.jobCategories.length > 1 ? (
            <div className="mt-0.5 truncate text-xs text-[var(--t3)]">
              +{document.jobCategories.length - 1} more (
              {document.jobCategories.slice(1).join(', ')})
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Seniority
          </div>
          <div className="mt-2 font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-[var(--t)]">
            {document.seniorityLevel ?? 'Not detected'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Experience
          </div>
          <div className="mt-2 font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-[var(--t)]">
            {formatExperienceValue(document.experienceYears)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Uploaded
          </div>
          <div className="mt-2 font-[family-name:var(--font-display)] text-base font-semibold leading-snug text-[var(--t)]">
            {uploaded.formatted}
          </div>
          <div className="mt-0.5 text-xs text-[var(--t3)]">{sourceLabel}</div>
        </div>
      </div>

      {/* Candidate Summary */}
      {document.summary?.trim() ? (
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--t3)]">
            Summary
          </div>
          <p className="text-[13.5px] leading-relaxed text-[var(--t2)]">
            {document.summary}
          </p>
        </div>
      ) : null}

      {/* Skills Found + Confidence */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold tracking-[0.08em] text-[var(--t3)]">
          <span>SKILLS FOUND</span>
          <span className="font-semibold tracking-normal text-[var(--br)]">
            {hasHumanEdits
              ? 'HR edited'
              : confidencePct !== null
                ? `Read automatically · ${confidencePct}% confidence`
                : 'Read automatically'}
          </span>
        </div>
        {document.skills.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {document.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-[var(--b)] bg-[var(--s2)] px-2.5 py-1 text-[12.5px] text-[var(--t2)]"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--t3)]">No skills detected yet.</p>
        )}
      </div>

      {/* Languages & Education */}
      {(document.languages.length > 0 || document.education?.trim()) ? (
        <div className="space-y-3 border-t border-[var(--b)] pt-4 text-sm">
          {document.education?.trim() ? (
            <div className="flex items-start gap-2.5 text-[var(--t2)]">
              <GraduationCap
                className="mt-0.5 h-4 w-4 flex-none text-[var(--t3)]"
                aria-hidden="true"
              />
              <span>{document.education}</span>
            </div>
          ) : null}
          {document.languages.length > 0 ? (
            <div className="flex items-start gap-2.5 text-[var(--t2)]">
              <Languages
                className="mt-0.5 h-4 w-4 flex-none text-[var(--t3)]"
                aria-hidden="true"
              />
              <span>{document.languages.join(', ')}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Contact Info */}
      <div className="flex flex-col gap-3 border-t border-[var(--b)] pt-4 text-sm">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--t3)]">
          Contact
        </span>

        <div className="flex items-center gap-2.5">
          <Mail className="h-4 w-4 flex-none text-[var(--t3)]" aria-hidden="true" />
          {document.candidateEmail?.trim() ? (
            <a
              href={`mailto:${document.candidateEmail}`}
              className="truncate text-[var(--t)] transition hover:text-[var(--br)] hover:underline"
            >
              {document.candidateEmail}
            </a>
          ) : (
            <span className="text-[var(--t3)]">Email not provided</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Phone className="h-4 w-4 flex-none text-[var(--t3)]" aria-hidden="true" />
          {document.candidatePhone?.trim() ? (
            <a
              href={`tel:${document.candidatePhone}`}
              className="text-[var(--t)] transition hover:text-[var(--br)] hover:underline"
            >
              {document.candidatePhone}
            </a>
          ) : (
            <span className="text-[var(--t3)]">Phone not provided</span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <MapPin className="h-4 w-4 flex-none text-[var(--t3)]" aria-hidden="true" />
          {document.location?.trim() ? (
            <span className="text-[var(--t)]">{document.location}</span>
          ) : (
            <span className="text-[var(--t3)]">Location not provided</span>
          )}
        </div>
      </div>
    </aside>
  );
}
