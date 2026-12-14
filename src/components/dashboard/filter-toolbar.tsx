'use client';

import * as React from 'react';
import { Check, ChevronDown, Search, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  SENIORITY_FILTER_OPTIONS,
  type DocumentSort,
  type FilterFacets,
  type ProcessingStatus,
  type UploadedRange,
} from '@/lib/search-types';
import { cn } from '@/lib/utils';

export interface DashboardQueryState {
  q: string;
  jobCategories: string[];
  seniority: string[];
  minExperience?: number;
  maxExperience?: number;
  skills: string[];
  status?: ProcessingStatus;
  uploadedRange?: UploadedRange;
  sort: DocumentSort;
  page: number;
  limit: number;
}

interface FilterToolbarProps {
  state: DashboardQueryState;
  facets: FilterFacets;
  onUpdate: (patch: Partial<DashboardQueryState>) => void;
}

const UPLOADED_OPTIONS: { value: UploadedRange | 'all'; label: string }[] = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
];

const STATUS_OPTIONS: { value: ProcessingStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'completed', label: 'Ready' },
  { value: 'needs_review', label: 'Needs review' },
  { value: 'processing', label: 'Processing' },
  { value: 'failed', label: 'Failed' },
];

const EXP_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: '0–2y', min: 0, max: 2 },
  { label: '2–5y', min: 2, max: 5 },
  { label: '5–10y', min: 5, max: 10 },
  { label: '10+y', min: 10, max: undefined },
];

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function formatExpBadge(min?: number, max?: number): string | null {
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined) return `${min}–${max}y`;
  if (min !== undefined) return `${min}+y`;
  return `≤${max}y`;
}

function FilterButton({
  label,
  badge,
  active,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  badge?: string | number | null;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-[42px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-[13.5px] font-semibold text-[var(--t)] transition-colors',
        active
          ? 'border-[var(--br)] bg-[var(--brs)]'
          : 'border-[var(--b)] bg-[var(--s)] hover:border-[var(--b2)] hover:bg-[var(--s2)]'
      )}
      {...props}
    >
      <span>{label}</span>
      {badge !== undefined && badge !== null ? (
        <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-[var(--btn)] px-1.5 text-[11.5px] font-semibold text-white">
          {badge}
        </span>
      ) : null}
      <ChevronDown className="h-3.5 w-3.5 text-[var(--t3)]" aria-hidden="true" />
    </button>
  );
}

export function FilterToolbar({ state, facets, onUpdate }: FilterToolbarProps) {
  const [searchInput, setSearchInput] = React.useState(state.q);
  const [skillSearch, setSkillSearch] = React.useState('');
  const [minExpDraft, setMinExpDraft] = React.useState(
    state.minExperience !== undefined ? String(state.minExperience) : ''
  );
  const [maxExpDraft, setMaxExpDraft] = React.useState(
    state.maxExperience !== undefined ? String(state.maxExperience) : ''
  );
  const [expPopoverOpen, setExpPopoverOpen] = React.useState(false);

  // Sync local search input when URL/state is cleared externally
  React.useEffect(() => {
    setSearchInput(state.q);
  }, [state.q]);

  React.useEffect(() => {
    setMinExpDraft(state.minExperience !== undefined ? String(state.minExperience) : '');
    setMaxExpDraft(state.maxExperience !== undefined ? String(state.maxExperience) : '');
  }, [state.minExperience, state.maxExperience]);

  // 350ms debounced semantic search dispatch
  React.useEffect(() => {
    if (searchInput.trim() === state.q.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      onUpdate({ q: searchInput.trim(), page: 1 });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, state.q, onUpdate]);

  const filteredSkills = React.useMemo(() => {
    const term = skillSearch.trim().toLowerCase();
    if (!term) return facets.skills;
    return facets.skills.filter((s) => s.toLowerCase().includes(term));
  }, [facets.skills, skillSearch]);

  const expBadge = formatExpBadge(state.minExperience, state.maxExperience);

  function applyExperienceDraft() {
    const parsedMin =
      minExpDraft.trim() !== '' ? Math.max(0, Number.parseInt(minExpDraft, 10)) : undefined;
    const parsedMax =
      maxExpDraft.trim() !== '' ? Math.max(0, Number.parseInt(maxExpDraft, 10)) : undefined;

    let minExperience =
      parsedMin !== undefined && Number.isFinite(parsedMin) ? parsedMin : undefined;
    let maxExperience =
      parsedMax !== undefined && Number.isFinite(parsedMax) ? parsedMax : undefined;

    if (
      minExperience !== undefined &&
      maxExperience !== undefined &&
      minExperience > maxExperience
    ) {
      [minExperience, maxExperience] = [maxExperience, minExperience];
    }

    onUpdate({ minExperience, maxExperience, page: 1 });
    setExpPopoverOpen(false);
  }

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--b)] bg-[var(--s)] p-2.5">
      <div className="flex h-[42px] min-w-[260px] flex-1 items-center gap-2.5 rounded-lg bg-[var(--s2)] px-3 text-[var(--t3)] focus-within:ring-2 focus-within:ring-[var(--br)]">
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <input
          type="search"
          aria-label="Semantic search CVs"
          placeholder="Search skills, roles, or describe a candidate…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onUpdate({ q: searchInput.trim(), page: 1 });
            }
          }}
          className="min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--t)] outline-none placeholder:text-[var(--t3)]"
        />
        {searchInput.trim().length > 0 ? (
          <div className="flex items-center gap-1.5">
            <span className="hidden items-center gap-1 rounded-full bg-[var(--brs)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--br)] sm:inline-flex">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Semantic
            </span>
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => {
                setSearchInput('');
                onUpdate({ q: '', page: 1 });
              }}
              className="grid h-6 w-6 cursor-pointer place-items-center rounded-md text-[var(--t3)] hover:bg-[var(--s3)] hover:text-[var(--t)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Specialization */}
      <Popover>
        <PopoverTrigger asChild>
          <FilterButton
            label="Specialization"
            active={state.jobCategories.length > 0}
            badge={state.jobCategories.length > 0 ? state.jobCategories.length : null}
          />
        </PopoverTrigger>
        <PopoverContent className="w-64">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            <span>Specialization</span>
            {state.jobCategories.length > 0 ? (
              <button
                type="button"
                onClick={() => onUpdate({ jobCategories: [], page: 1 })}
                className="cursor-pointer font-semibold normal-case text-[var(--br)] hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>
          {facets.jobCategories.length === 0 ? (
            <p className="m-0 py-3 text-xs text-[var(--t3)]">No categories detected yet.</p>
          ) : (
            <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pr-1">
              {facets.jobCategories.map((cat) => {
                const checked = state.jobCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() =>
                      onUpdate({
                        jobCategories: toggleValue(state.jobCategories, cat),
                        page: 1,
                      })
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--s2)]"
                  >
                    <span className="truncate">{cat}</span>
                    <span
                      className={cn(
                        'grid h-4 w-4 shrink-0 place-items-center rounded border',
                        checked
                          ? 'border-[var(--btn)] bg-[var(--btn)] text-white'
                          : 'border-[var(--b2)]'
                      )}
                    >
                      {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Seniority */}
      <Popover>
        <PopoverTrigger asChild>
          <FilterButton
            label="Seniority"
            active={state.seniority.length > 0}
            badge={state.seniority.length > 0 ? state.seniority.length : null}
          />
        </PopoverTrigger>
        <PopoverContent className="w-56">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            <span>Seniority</span>
            {state.seniority.length > 0 ? (
              <button
                type="button"
                onClick={() => onUpdate({ seniority: [], page: 1 })}
                className="cursor-pointer font-semibold normal-case text-[var(--br)] hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>
          <div className="flex flex-col gap-1">
            {SENIORITY_FILTER_OPTIONS.map((lvl) => {
              const checked = state.seniority.includes(lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() =>
                    onUpdate({
                      seniority: toggleValue(state.seniority, lvl),
                      page: 1,
                    })
                  }
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--s2)]"
                >
                  <span>{lvl}</span>
                  <span
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded border',
                      checked
                        ? 'border-[var(--btn)] bg-[var(--btn)] text-white'
                        : 'border-[var(--b2)]'
                    )}
                  >
                    {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      {/* Experience Range */}
      <Popover open={expPopoverOpen} onOpenChange={setExpPopoverOpen}>
        <PopoverTrigger asChild>
          <FilterButton
            label="Experience"
            active={expBadge !== null}
            badge={expBadge}
          />
        </PopoverTrigger>
        <PopoverContent className="w-64">
          <div className="mb-2.5 flex items-center justify-between text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            <span>Years of Experience</span>
            {expBadge ? (
              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    minExperience: undefined,
                    maxExperience: undefined,
                    page: 1,
                  });
                  setExpPopoverOpen(false);
                }}
                className="cursor-pointer font-semibold normal-case text-[var(--br)] hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {EXP_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onUpdate({
                    minExperience: preset.min,
                    maxExperience: preset.max,
                    page: 1,
                  });
                  setExpPopoverOpen(false);
                }}
                className="cursor-pointer rounded-md border border-[var(--b)] bg-[var(--s2)] px-2 py-1 font-mono text-xs font-semibold text-[var(--t2)] hover:border-[var(--br)] hover:text-[var(--t)]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-[var(--t3)]">
              Min years
              <input
                type="number"
                min={0}
                max={50}
                placeholder="0"
                value={minExpDraft}
                onChange={(e) => setMinExpDraft(e.target.value)}
                className="h-9 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2.5 text-sm text-[var(--t)] outline-none focus:border-[var(--br)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--t3)]">
              Max years
              <input
                type="number"
                min={0}
                max={50}
                placeholder="Any"
                value={maxExpDraft}
                onChange={(e) => setMaxExpDraft(e.target.value)}
                className="h-9 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2.5 text-sm text-[var(--t)] outline-none focus:border-[var(--br)]"
              />
            </label>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={applyExperienceDraft}
            className="mt-3 w-full"
          >
            Apply range
          </Button>
        </PopoverContent>
      </Popover>

      {/* Skills */}
      <Popover>
        <PopoverTrigger asChild>
          <FilterButton
            label="Skills"
            active={state.skills.length > 0}
            badge={state.skills.length > 0 ? state.skills.length : null}
          />
        </PopoverTrigger>
        <PopoverContent className="w-64">
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            <span>Skills</span>
            {state.skills.length > 0 ? (
              <button
                type="button"
                onClick={() => onUpdate({ skills: [], page: 1 })}
                className="cursor-pointer font-semibold normal-case text-[var(--br)] hover:underline"
              >
                Reset
              </button>
            ) : null}
          </div>
          <input
            type="text"
            aria-label="Filter skills list"
            placeholder="Filter skills…"
            value={skillSearch}
            onChange={(e) => setSkillSearch(e.target.value)}
            className="mb-2 h-8 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2.5 text-xs text-[var(--t)] outline-none focus:border-[var(--br)]"
          />
          {filteredSkills.length === 0 ? (
            <p className="m-0 py-3 text-xs text-[var(--t3)]">No matching skills found.</p>
          ) : (
            <div className="flex max-h-56 flex-col gap-1 overflow-y-auto pr-1">
              {filteredSkills.map((skill) => {
                const checked = state.skills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() =>
                      onUpdate({
                        skills: toggleValue(state.skills, skill),
                        page: 1,
                      })
                    }
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--s2)]"
                  >
                    <span className="truncate">{skill}</span>
                    <span
                      className={cn(
                        'grid h-4 w-4 shrink-0 place-items-center rounded border',
                        checked
                          ? 'border-[var(--btn)] bg-[var(--btn)] text-white'
                          : 'border-[var(--b2)]'
                      )}
                    >
                      {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Uploaded Date */}
      <Popover>
        <PopoverTrigger asChild>
          <FilterButton
            label="Uploaded"
            active={state.uploadedRange !== undefined}
            badge={state.uploadedRange ? state.uploadedRange : null}
          />
        </PopoverTrigger>
        <PopoverContent className="w-52">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Upload Date
          </div>
          <div className="flex flex-col gap-1">
            {UPLOADED_OPTIONS.map((opt) => {
              const selected =
                (opt.value === 'all' && !state.uploadedRange) ||
                state.uploadedRange === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdate({
                      uploadedRange: opt.value === 'all' ? undefined : opt.value,
                      page: 1,
                    })
                  }
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--s2)]',
                    selected && 'bg-[var(--brs)] font-semibold text-[var(--br)]'
                  )}
                >
                  <span>{opt.label}</span>
                  {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      {/* Status */}
      <Popover>
        <PopoverTrigger asChild>
          <FilterButton
            label="Status"
            active={state.status !== undefined}
            badge={state.status ? 1 : null}
          />
        </PopoverTrigger>
        <PopoverContent className="w-52">
          <div className="mb-2 text-xs font-bold uppercase tracking-[0.06em] text-[var(--t3)]">
            Processing Status
          </div>
          <div className="flex flex-col gap-1">
            {STATUS_OPTIONS.map((opt) => {
              const selected =
                (opt.value === 'all' && !state.status) || state.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdate({
                      status: opt.value === 'all' ? undefined : opt.value,
                      page: 1,
                    })
                  }
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-[var(--s2)]',
                    selected && 'bg-[var(--brs)] font-semibold text-[var(--br)]'
                  )}
                >
                  <span>{opt.label}</span>
                  {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
