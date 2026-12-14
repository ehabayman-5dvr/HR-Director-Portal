'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationBarProps {
  page: number;
  limit: number;
  total: number;
  disabled?: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

export function PaginationBar({
  page,
  limit,
  total,
  disabled = false,
  onPageChange,
  onLimitChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = Math.min(total, page * limit);

  const visiblePages = React.useMemo(() => {
    const pages: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    for (let p = adjustedStart; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--b)] bg-[var(--s)] px-4 py-3 text-[13px] text-[var(--t2)]">
      <div className="flex items-center gap-2.5">
        <label htmlFor="rows-per-page" className="text-[var(--t2)]">
          Rows per page
        </label>
        <select
          id="rows-per-page"
          aria-label="Rows per page"
          value={limit}
          disabled={disabled}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          className="h-8 cursor-pointer rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2 font-semibold text-[var(--t)] outline-none hover:border-[var(--b2)]"
        >
          {PAGE_SIZE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        <span>
          ·{' '}
          <strong className="font-semibold text-[var(--t)]">
            {startItem}–{endItem}
          </strong>{' '}
          of {total}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--b)] bg-[var(--s)] text-[var(--t2)] transition-colors hover:bg-[var(--s2)] hover:text-[var(--t)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        {visiblePages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            disabled={disabled}
            aria-label={`Page ${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'grid h-8 min-w-[32px] cursor-pointer place-items-center rounded-lg px-2 text-xs font-semibold transition-colors',
              p === page
                ? 'bg-[var(--t)] text-[var(--bg)]'
                : 'border border-transparent text-[var(--t2)] hover:bg-[var(--s2)] hover:text-[var(--t)]'
            )}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Next page"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--b)] bg-[var(--s)] text-[var(--t2)] transition-colors hover:bg-[var(--s2)] hover:text-[var(--t)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
