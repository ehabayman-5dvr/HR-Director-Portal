'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const REVIEW_REASON_LABELS: Record<string, string> = {
  missing_contact: 'Missing contact',
  missing_location: 'Missing location',
  missing_experience: 'Missing experience',
  missing_current_title: 'Missing title',
  missing_name: 'Missing name',
  missing_category: 'Missing category',
  low_confidence: 'Low confidence',
  model_flagged: 'Needs check',
  unreadable_text: 'Unreadable text',
};

export function formatReviewReason(reason: string): string {
  return REVIEW_REASON_LABELS[reason] ?? reason.replace(/_/g, ' ');
}

const AVATAR_PALETTE = [
  '#D9124F',
  '#5B5BD6',
  '#1E9E8A',
  '#2C8C9E',
  '#C2772B',
  '#8A5CD6',
  '#B8478F',
  '#4C7BD9',
  '#3E9A5B',
  '#C45A3A',
] as const;

const CATEGORY_DOT_PALETTE = [
  '#E0457B',
  '#C23A8A',
  '#5B5BD6',
  '#1E9E8A',
  '#C2772B',
  '#4C7BD9',
  '#3E9A5B',
] as const;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getAvatarColor(seed: string): string {
  return AVATAR_PALETTE[hashString(seed) % AVATAR_PALETTE.length] ?? '#D9124F';
}

export function getCategoryDotColor(category: string): string {
  return (
    CATEGORY_DOT_PALETTE[hashString(category.toLowerCase()) % CATEGORY_DOT_PALETTE.length] ??
    '#E0457B'
  );
}

export function formatRelativeDate(dateInput: Date | string): {
  relative: string;
  formatted: string;
} {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return { relative: '—', formatted: '—' };
  }

  const formatted = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return { relative: 'Just now', formatted };
  if (diffMins < 60) return { relative: `${diffMins} min ago`, formatted };

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return { relative: `${diffHours} hr ago`, formatted };

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return { relative: 'Yesterday', formatted };
  if (diffDays < 7) return { relative: `${diffDays} days ago`, formatted };

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks === 1) return { relative: '1 week ago', formatted };
  if (diffWeeks < 4) return { relative: `${diffWeeks} weeks ago`, formatted };

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths <= 1) return { relative: '1 month ago', formatted };
  return { relative: `${diffMonths} months ago`, formatted };
}

export function SeniorityBadge({ level }: { level: string | null }) {
  if (!level) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-dashed border-current px-2.5 text-xs font-semibold text-[#E9A53A] [[data-theme=light]_&]:text-[#9A5A00]">
        Not detected
      </span>
    );
  }

  const styles: Record<string, string> = {
    Intern:
      'bg-[rgba(160,160,172,0.14)] text-[#A0A0AC] [[data-theme=light]_&]:text-[#5F5F6B]',
    Junior:
      'bg-[rgba(101,168,255,0.13)] text-[#65A8FF] [[data-theme=light]_&]:text-[#1F6CC4]',
    'Mid Level':
      'bg-[rgba(168,137,255,0.14)] text-[#A889FF] [[data-theme=light]_&]:text-[#6A3FD6]',
    Senior:
      'bg-[rgba(255,47,117,0.14)] text-[#FF5C93] [[data-theme=light]_&]:text-[#C2104F]',
    Lead:
      'bg-[rgba(255,190,92,0.13)] text-[#FFBE5C] [[data-theme=light]_&]:text-[#9A5A00]',
  };

  return (
    <span
      className={cn(
        'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold',
        styles[level] ?? 'bg-[var(--s3)] text-[var(--t2)]'
      )}
    >
      {level}
    </span>
  );
}

interface ProcessingStatusBadgeProps {
  status: string;
  reviewReasons?: string[];
  errorMessage?: string | null;
  onRetry?: () => void;
  isRetrying?: boolean;
  showInlineReasons?: boolean;
}

export function ProcessingStatusBadge({
  status,
  reviewReasons = [],
  errorMessage,
  onRetry,
  isRetrying = false,
  showInlineReasons = false,
}: ProcessingStatusBadgeProps) {
  if (status === 'processing') {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--s3)] px-2.5 text-xs font-semibold text-[var(--t2)]">
        <Loader2 className="h-3 w-3 animate-spin text-[var(--br)]" aria-hidden="true" />
        Processing
      </span>
    );
  }

  if (status === 'needs_review') {
    const formattedReasons = reviewReasons.map(formatReviewReason);
    const titleText =
      formattedReasons.length > 0
        ? `Needs review: ${formattedReasons.join(', ')}`
        : 'Needs HR review';

    return (
      <div className="flex flex-col items-start gap-1">
        <span
          title={titleText}
          className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--warn-bg)] px-2.5 text-xs font-semibold text-[var(--warn)]"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          Needs review
        </span>
        {showInlineReasons && formattedReasons.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {formattedReasons.slice(0, 3).map((label) => (
              <span
                key={label}
                className="rounded border border-[var(--warn)]/30 bg-[var(--warn-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--warn)]"
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (status === 'failed') {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          title={errorMessage ?? 'Processing failed'}
          className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--dg-bg)] px-2.5 text-xs font-semibold text-[var(--dg)]"
        >
          <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          Failed
        </span>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            aria-label="Retry AI processing"
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-[var(--b)] bg-[var(--s)] px-2 text-[11px] font-semibold text-[var(--t)] transition-colors hover:border-[var(--br)] hover:text-[var(--br)] disabled:opacity-50"
          >
            <RotateCcw
              className={cn('h-3 w-3', isRetrying && 'animate-spin')}
              aria-hidden="true"
            />
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--ok-bg)] px-2.5 text-xs font-semibold text-[var(--ok)]">
      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
      Ready
    </span>
  );
}
