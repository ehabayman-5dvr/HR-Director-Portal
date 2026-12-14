'use client';

import * as React from 'react';
import { LayoutGrid, Table2, X } from 'lucide-react';
import type { DashboardQueryState } from '@/components/dashboard/filter-toolbar';
import type { DashboardViewMode } from '@/lib/dashboard-view';
import type { DocumentSort } from '@/lib/search';
import { cn } from '@/lib/utils';

export type { DashboardViewMode };

interface ActiveFilterChipsProps {
  state: DashboardQueryState;
  shownCount: number;
  totalFiltered: number;
  totalLibrary: number;
  viewMode: DashboardViewMode;
  onViewModeChange: (mode: DashboardViewMode) => void;
  onUpdate: (patch: Partial<DashboardQueryState>) => void;
  onClearAll: () => void;
}

const RANGE_LABELS: Record<string, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
};

const STATUS_LABELS: Record<string, string> = {
  completed: 'Ready',
  needs_review: 'Needs review',
  processing: 'Processing',
  failed: 'Failed',
};

function Chip({
  prefix,
  value,
  onRemove,
}: {
  prefix: string;
  value: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full border border-[var(--b)] bg-[var(--s)] px-2.5 text-[12.5px] text-[var(--t)]">
      <span className="text-[var(--t3)]">{prefix}:</span>
      <span className="font-medium">{value}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${prefix} ${value}`}
        className="grid h-4 w-4 cursor-pointer place-items-center rounded-full text-[var(--t3)] transition-colors hover:bg-[var(--s3)] hover:text-[var(--t)]"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </span>
  );
}

export function ActiveFilterChips({
  state,
  shownCount,
  totalFiltered,
  totalLibrary,
  viewMode,
  onViewModeChange,
  onUpdate,
  onClearAll,
}: ActiveFilterChipsProps) {
  const hasExp =
    state.minExperience !== undefined || state.maxExperience !== undefined;
  const expText =
    state.minExperience !== undefined && state.maxExperience !== undefined
      ? `${state.minExperience}–${state.maxExperience} yrs`
      : state.minExperience !== undefined
        ? `${state.minExperience}+ yrs`
        : state.maxExperience !== undefined
          ? `Up to ${state.maxExperience} yrs`
          : '';

  const hasAnyFilter =
    Boolean(state.q.trim()) ||
    state.jobCategories.length > 0 ||
    state.seniority.length > 0 ||
    hasExp ||
    state.skills.length > 0 ||
    state.uploadedRange !== undefined ||
    state.status !== undefined;

  const isSemanticActive = state.q.trim().length > 0;

  return (
    <div className="mt-3.5 mb-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {isSemanticActive ? (
          <Chip
            prefix="Search"
            value={`"${state.q}"`}
            onRemove={() => onUpdate({ q: '', page: 1 })}
          />
        ) : null}

        {state.jobCategories.map((cat) => (
          <Chip
            key={`cat-${cat}`}
            prefix="Specialization"
            value={cat}
            onRemove={() =>
              onUpdate({
                jobCategories: state.jobCategories.filter((item) => item !== cat),
                page: 1,
              })
            }
          />
        ))}

        {state.seniority.map((lvl) => (
          <Chip
            key={`sen-${lvl}`}
            prefix="Seniority"
            value={lvl}
            onRemove={() =>
              onUpdate({
                seniority: state.seniority.filter((item) => item !== lvl),
                page: 1,
              })
            }
          />
        ))}

        {hasExp ? (
          <Chip
            prefix="Experience"
            value={expText}
            onRemove={() =>
              onUpdate({
                minExperience: undefined,
                maxExperience: undefined,
                page: 1,
              })
            }
          />
        ) : null}

        {state.skills.map((skill) => (
          <Chip
            key={`skill-${skill}`}
            prefix="Skill"
            value={skill}
            onRemove={() =>
              onUpdate({
                skills: state.skills.filter((item) => item !== skill),
                page: 1,
              })
            }
          />
        ))}

        {state.uploadedRange ? (
          <Chip
            prefix="Uploaded"
            value={RANGE_LABELS[state.uploadedRange] ?? state.uploadedRange}
            onRemove={() => onUpdate({ uploadedRange: undefined, page: 1 })}
          />
        ) : null}

        {state.status ? (
          <Chip
            prefix="Status"
            value={STATUS_LABELS[state.status] ?? state.status}
            onRemove={() => onUpdate({ status: undefined, page: 1 })}
          />
        ) : null}

        {hasAnyFilter ? (
          <button
            type="button"
            onClick={onClearAll}
            className="cursor-pointer rounded-lg px-2 py-1 text-[12.5px] font-semibold text-[var(--br)] transition-colors hover:bg-[var(--brs)]"
          >
            Clear all
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-[var(--t2)]">
        <span>
          <strong className="font-semibold text-[var(--t)]">{shownCount}</strong> of{' '}
          {hasAnyFilter ? `${totalFiltered} matching` : `${totalLibrary}`} CVs
        </span>

        {isSemanticActive ? (
          <span className="inline-flex h-9 items-center rounded-lg border border-[var(--br)]/40 bg-[var(--brs)] px-3 text-xs font-semibold text-[var(--br)]">
            Best semantic match
          </span>
        ) : (
          <select
            aria-label="Sort CVs"
            value={state.sort}
            onChange={(e) =>
              onUpdate({ sort: e.target.value as DocumentSort, page: 1 })
            }
            className="h-9 cursor-pointer rounded-lg border border-[var(--b)] bg-[var(--s)] px-3 text-[13px] font-semibold text-[var(--t)] outline-none hover:border-[var(--b2)]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="experience_desc">Most experience</option>
          </select>
        )}

        <div
          role="group"
          aria-label="View mode"
          className="inline-flex rounded-[10px] bg-[var(--s3)] p-[3px]"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={cn(
              'grid h-[30px] w-[34px] cursor-pointer place-items-center rounded-[7px] transition-colors',
              viewMode === 'list'
                ? 'bg-[var(--s)] text-[var(--t)] shadow-xs'
                : 'text-[var(--t3)] hover:text-[var(--t)]'
            )}
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('card')}
            aria-label="Card view"
            aria-pressed={viewMode === 'card'}
            className={cn(
              'grid h-[30px] w-[34px] cursor-pointer place-items-center rounded-[7px] transition-colors',
              viewMode === 'card'
                ? 'bg-[var(--s)] text-[var(--t)] shadow-xs'
                : 'text-[var(--t3)] hover:text-[var(--t)]'
            )}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
