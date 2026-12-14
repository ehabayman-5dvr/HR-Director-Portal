'use client';

import * as React from 'react';
import Link from 'next/link';
import { Download, Eye, Tag, Trash2 } from 'lucide-react';
import { LIST_GRID_COLUMNS } from '@/components/dashboard/dashboard-skeletons';
import {
  formatRelativeDate,
  getAvatarColor,
  getCategoryDotColor,
  ProcessingStatusBadge,
  SeniorityBadge,
} from '@/components/dashboard/status-badge';
import type { DashboardDocumentItem } from '@/lib/search';
import { cn, getInitials } from '@/lib/utils';

interface DocumentListViewProps {
  items: DashboardDocumentItem[];
  dimmed?: boolean;
  retryingIds?: Set<string>;
  onEditTags?: (doc: DashboardDocumentItem) => void;
  onDownload?: (doc: DashboardDocumentItem) => void;
  onDelete?: (doc: DashboardDocumentItem) => void;
  onRetry?: (doc: DashboardDocumentItem) => void;
}

export function DocumentListView({
  items,
  dimmed = false,
  retryingIds,
  onEditTags,
  onDownload,
  onDelete,
  onRetry,
}: DocumentListViewProps) {
  return (
    <div
      className={cn(
        'overflow-x-auto rounded-2xl border border-[var(--b)] bg-[var(--s)] transition-opacity duration-150',
        dimmed && 'opacity-60'
      )}
    >
      <div className="min-w-[980px]">
        <div
          className={`grid ${LIST_GRID_COLUMNS} items-center gap-3 border-b border-[var(--b)] bg-[var(--s2)] px-4 py-3 text-[11.5px] font-bold tracking-[0.06em] text-[var(--t3)]`}
        >
          <span>CANDIDATE</span>
          <span>SPECIALIZATION</span>
          <span>SENIORITY</span>
          <span>EXPERIENCE</span>
          <span>UPLOADED</span>
          <span>STATUS</span>
          <span className="text-right">ACTIONS</span>
        </div>

        <div className="divide-y divide-[var(--b)]">
          {items.map((doc) => {
            const displayName = doc.candidateName || doc.fileName;
            const subtitle = doc.currentTitle || (doc.candidateName ? doc.fileName : doc.fileType.toUpperCase());
            const initials = getInitials(displayName);
            const avatarBg = getAvatarColor(displayName);

            const primaryCategory = doc.jobCategories[0] ?? null;
            const extraCategories = Math.max(0, doc.jobCategories.length - 1);

            const hasExperience = doc.experienceYears !== null;
            const expPct = hasExperience
              ? Math.max(6, Math.min(100, ((doc.experienceYears ?? 0) / 15) * 100))
              : 0;

            const { relative, formatted } = formatRelativeDate(doc.uploadedAt);

            return (
              <div
                key={doc.id}
                className={`grid ${LIST_GRID_COLUMNS} items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-[var(--s2)]/60`}
              >
                <Link
                  href={`/cv/${doc.id}`}
                  prefetch={false}
                  className="group flex min-w-0 items-center gap-3 no-underline"
                >
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white"
                    style={{ backgroundColor: avatarBg }}
                  >
                    {initials}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <strong className="truncate text-sm font-semibold text-[var(--t)] transition-colors group-hover:text-[var(--br)]">
                      {displayName}
                    </strong>
                    <span className="truncate text-xs text-[var(--t3)]">{subtitle}</span>
                  </span>
                </Link>

                <div className="flex min-w-0 items-center gap-2 font-medium text-[var(--t)]">
                  {primaryCategory ? (
                    <>
                      <span
                        className="h-2 w-2 shrink-0 rounded-[3px]"
                        style={{ backgroundColor: getCategoryDotColor(primaryCategory) }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{primaryCategory}</span>
                      {extraCategories > 0 ? (
                        <span className="shrink-0 rounded bg-[var(--s3)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--t2)]">
                          +{extraCategories}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-xs text-[var(--t3)]">Uncategorized</span>
                  )}
                </div>

                <div>
                  <SeniorityBadge level={doc.seniorityLevel} />
                </div>

                <div className="flex items-center gap-2.5 font-semibold">
                  {hasExperience ? (
                    <>
                      <span className="whitespace-nowrap">
                        {doc.experienceYears} {doc.experienceYears === 1 ? 'yr' : 'yrs'}
                      </span>
                      <span className="h-1 w-14 shrink-0 overflow-hidden rounded-full bg-[var(--s3)]">
                        <span
                          className="block h-full bg-[var(--br)]"
                          style={{ width: `${expPct}%` }}
                        />
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-[#E9A53A] [[data-theme=light]_&]:text-[#9A5A00]">
                      Not detected
                    </span>
                  )}
                </div>

                <div className="flex flex-col leading-tight">
                  <span className="text-[13px] text-[var(--t)]">{relative}</span>
                  <span className="mt-0.5 text-xs text-[var(--t3)]">{formatted}</span>
                </div>

                <div>
                  <ProcessingStatusBadge
                    status={doc.processingStatus}
                    reviewReasons={doc.reviewReasons}
                    errorMessage={doc.errorMessage}
                    isRetrying={retryingIds?.has(doc.id)}
                    onRetry={onRetry ? () => onRetry(doc) : undefined}
                  />
                </div>

                <div className="flex items-center justify-end gap-1 text-[var(--t2)]">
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
            );
          })}
        </div>
      </div>
    </div>
  );
}
