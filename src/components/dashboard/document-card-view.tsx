'use client';

import * as React from 'react';
import Link from 'next/link';
import { Download, Eye, Tag, Trash2 } from 'lucide-react';
import {
  formatRelativeDate,
  getAvatarColor,
  getCategoryDotColor,
  ProcessingStatusBadge,
  SeniorityBadge,
} from '@/components/dashboard/status-badge';
import type { DashboardDocumentItem } from '@/lib/search';
import { cn, getInitials } from '@/lib/utils';

interface DocumentCardViewProps {
  items: DashboardDocumentItem[];
  dimmed?: boolean;
  retryingIds?: Set<string>;
  onEditTags?: (doc: DashboardDocumentItem) => void;
  onDownload?: (doc: DashboardDocumentItem) => void;
  onDelete?: (doc: DashboardDocumentItem) => void;
  onRetry?: (doc: DashboardDocumentItem) => void;
}

export function DocumentCardView({
  items,
  dimmed = false,
  retryingIds,
  onEditTags,
  onDownload,
  onDelete,
  onRetry,
}: DocumentCardViewProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-4 transition-opacity duration-150 md:grid-cols-2 xl:grid-cols-3',
        dimmed && 'opacity-60'
      )}
    >
      {items.map((doc) => {
        const displayName = doc.candidateName || doc.fileName;
        const subtitle =
          doc.currentTitle ||
          (doc.candidateName ? doc.fileName : 'Candidate profile');
        const initials = getInitials(displayName);
        const avatarBg = getAvatarColor(displayName);
        const primaryCategory = doc.jobCategories[0] ?? null;
        const { relative, formatted } = formatRelativeDate(doc.uploadedAt);

        const visibleSkills = doc.skills.slice(0, 4);
        const extraSkills = Math.max(0, doc.skills.length - visibleSkills.length);

        return (
          <article
            key={doc.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--b)] bg-[var(--s)] p-5 transition-colors hover:border-[var(--b2)]"
          >
            <div className="flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <Link
                  href={`/cv/${doc.id}`}
                  prefetch={false}
                  className="group flex min-w-0 items-center gap-3 no-underline"
                >
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white"
                    style={{ backgroundColor: avatarBg }}
                  >
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <h3 className="m-0 truncate font-[family-name:var(--font-display)] text-base font-semibold text-[var(--t)] transition-colors group-hover:text-[var(--br)]">
                      {displayName}
                    </h3>
                    <p className="m-0 truncate text-xs text-[var(--t3)]">{subtitle}</p>
                  </div>
                </Link>

                <span
                  className={cn(
                    'shrink-0 rounded-md px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase',
                    doc.fileType === 'pdf'
                      ? 'bg-[rgba(224,53,60,0.12)] text-[#E0353C] [[data-theme=dark]_&]:text-[#FF6B70]'
                      : 'bg-[rgba(47,107,235,0.12)] text-[#4F86F7]'
                  )}
                >
                  {doc.fileType}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {primaryCategory ? (
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--b)] bg-[var(--s2)] px-2.5 text-xs font-medium text-[var(--t)]">
                    <span
                      className="h-2 w-2 rounded-[2px]"
                      style={{ backgroundColor: getCategoryDotColor(primaryCategory) }}
                      aria-hidden="true"
                    />
                    {primaryCategory}
                  </span>
                ) : null}
                <SeniorityBadge level={doc.seniorityLevel} />
                {doc.experienceYears !== null ? (
                  <span className="inline-flex h-6 items-center rounded-full bg-[var(--s3)] px-2.5 font-mono text-xs font-semibold text-[var(--t2)]">
                    {doc.experienceYears}y exp
                  </span>
                ) : null}
              </div>

              {visibleSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {visibleSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-[var(--b)] bg-[var(--s2)] px-2 py-0.5 text-xs text-[var(--t2)]"
                    >
                      {skill}
                    </span>
                  ))}
                  {extraSkills > 0 ? (
                    <span className="rounded-md bg-[var(--s3)] px-2 py-0.5 font-mono text-xs text-[var(--t3)]">
                      +{extraSkills}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--b)] pt-3">
              <div className="flex flex-col gap-1">
                <ProcessingStatusBadge
                  status={doc.processingStatus}
                  reviewReasons={doc.reviewReasons}
                  errorMessage={doc.errorMessage}
                  isRetrying={retryingIds?.has(doc.id)}
                  onRetry={onRetry ? () => onRetry(doc) : undefined}
                  showInlineReasons
                />
                <span className="text-[11.5px] text-[var(--t3)]" title={formatted}>
                  {relative} · {doc.source === 'careers_page' ? 'Careers' : 'HR'}
                </span>
              </div>

              <div className="flex items-center gap-1 text-[var(--t2)]">
                <Link
                  href={`/cv/${doc.id}`}
                  prefetch={false}
                  aria-label={`Open CV ${displayName}`}
                  title="Open CV"
                  className="grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-[var(--s3)] hover:text-[var(--br)]"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </Link>
                {onEditTags ? (
                  <button
                    type="button"
                    onClick={() => onEditTags(doc)}
                    aria-label={`Edit tags for ${displayName}`}
                    title="Edit tags"
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-[var(--s3)] hover:text-[var(--t)]"
                  >
                    <Tag className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                {onDownload ? (
                  <button
                    type="button"
                    onClick={() => onDownload(doc)}
                    aria-label={`Download ${doc.fileName}`}
                    title="Download original"
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-[var(--s3)] hover:text-[var(--t)]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                {onDelete ? (
                  <button
                    type="button"
                    onClick={() => onDelete(doc)}
                    aria-label={`Delete ${displayName}`}
                    title="Delete CV"
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-[var(--dg-bg)] hover:text-[var(--dg)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
