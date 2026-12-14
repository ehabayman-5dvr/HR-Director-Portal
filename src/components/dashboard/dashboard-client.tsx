'use client';

import * as React from 'react';
import { AlertTriangle, FileSearch, Inbox, Upload } from 'lucide-react';
import {
  DeleteConfirmModal,
  type DeleteCvTarget,
} from '@/components/cv/delete-confirm-modal';
import { EditTagsDrawer } from '@/components/cv/edit-tags-drawer';
import { ActiveFilterChips } from '@/components/dashboard/active-filter-chips';
import {
  CardViewSkeleton,
  ListViewSkeleton,
} from '@/components/dashboard/dashboard-skeletons';
import { DocumentCardView } from '@/components/dashboard/document-card-view';
import { DocumentListView } from '@/components/dashboard/document-list-view';
import {
  FilterToolbar,
  type DashboardQueryState,
} from '@/components/dashboard/filter-toolbar';
import { PaginationBar } from '@/components/dashboard/pagination-bar';
import { Button } from '@/components/ui/button';
import { HrUploadModal } from '@/components/upload/hr-upload-modal';
import {
  buildDashboardViewCookieString,
  DASHBOARD_VIEW_COOKIE,
  readDashboardViewCookieFromString,
  type DashboardViewMode,
} from '@/lib/dashboard-view';
import type { CvDetailDocument } from '@/lib/document-types';
import type { DocumentPreviewPayload } from '@/lib/preview';
import type {
  DashboardDocumentItem,
  DashboardStats,
  FilterFacets,
} from '@/lib/search-types';

const ANTI_FLASH_THRESHOLD_MS = 150;
const POLL_INTERVAL_MS = 3000;

function toDashboardItem(doc: CvDetailDocument): DashboardDocumentItem {
  return {
    id: doc.id,
    fileName: doc.fileName,
    fileType: doc.fileType,
    source: doc.source,
    candidateName: doc.candidateName,
    currentTitle: doc.currentTitle,
    jobCategories: doc.jobCategories,
    seniorityLevel: doc.seniorityLevel,
    experienceYears: doc.experienceYears,
    skills: doc.skills,
    languages: doc.languages,
    summary: doc.summary,
    processingStatus: doc.processingStatus,
    errorMessage: doc.errorMessage,
    confidence: doc.confidence,
    needsReview: doc.needsReview,
    reviewReasons: doc.reviewReasons,
    uploadedAt: new Date(doc.uploadedAt),
  };
}

interface DashboardClientProps {
  initialItems: DashboardDocumentItem[];
  initialTotal: number;
  initialStats: DashboardStats;
  initialFacets: FilterFacets;
  initialState: DashboardQueryState;
  initialViewMode?: DashboardViewMode;
  initialWarning?: string;
}

function serializeQueryState(state: DashboardQueryState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  for (const cat of state.jobCategories) params.append('jobCategories', cat);
  for (const lvl of state.seniority) params.append('seniority', lvl);
  if (state.minExperience !== undefined) {
    params.set('minExperience', String(state.minExperience));
  }
  if (state.maxExperience !== undefined) {
    params.set('maxExperience', String(state.maxExperience));
  }
  for (const skill of state.skills) params.append('skills', skill);
  if (state.status) params.set('status', state.status);
  if (state.uploadedRange) params.set('uploadedRange', state.uploadedRange);
  if (state.sort !== 'newest') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));
  if (state.limit !== 25) params.set('limit', String(state.limit));
  return params.toString();
}

export function DashboardClient({
  initialItems,
  initialTotal,
  initialStats,
  initialFacets,
  initialState,
  initialViewMode = 'list',
  initialWarning,
}: DashboardClientProps) {
  const [queryState, setQueryState] = React.useState<DashboardQueryState>(initialState);
  const [items, setItems] = React.useState<DashboardDocumentItem[]>(initialItems);
  const [totalFiltered, setTotalFiltered] = React.useState(initialTotal);
  const [stats, setStats] = React.useState<DashboardStats>(initialStats);
  const [facets, setFacets] = React.useState<FilterFacets>(initialFacets);
  const [searchWarning, setSearchWarning] = React.useState<string | undefined>(
    initialWarning
  );
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  const [viewMode, setViewMode] = React.useState<DashboardViewMode>(initialViewMode);
  const [isDimmed, setIsDimmed] = React.useState(false);
  const [showSkeleton, setShowSkeleton] = React.useState(false);
  const [uploadModalOpen, setUploadModalOpen] = React.useState(false);
  const [retryingIds, setRetryingIds] = React.useState<Set<string>>(() => new Set());
  const [editingDocId, setEditingDocId] = React.useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState<DeleteCvTarget | null>(null);

  const abortRef = React.useRef<AbortController | null>(null);
  const rollbackItemsRef = React.useRef<DashboardDocumentItem[] | null>(null);
  const queryStateRef = React.useRef<DashboardQueryState>(queryState);
  queryStateRef.current = queryState;

  React.useEffect(() => {
    const cookieMode = readDashboardViewCookieFromString(window.document.cookie);
    if (cookieMode) {
      if (cookieMode !== viewMode) {
        setViewMode(cookieMode);
      }
      return;
    }

    try {
      const saved = window.localStorage.getItem(DASHBOARD_VIEW_COOKIE);
      if (saved === 'list' || saved === 'card') {
        setViewMode(saved);
        window.document.cookie = buildDashboardViewCookieString(saved);
      }
    } catch {
      // Ignore storage read errors
    }
    // Run once on mount to migrate any legacy localStorage-only preference
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleViewModeChange = React.useCallback((mode: DashboardViewMode) => {
    setViewMode(mode);
    try {
      window.document.cookie = buildDashboardViewCookieString(mode);
      window.localStorage.setItem(DASHBOARD_VIEW_COOKIE, mode);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const fetchDocuments = React.useCallback(
    async (nextState: DashboardQueryState, options?: { silent?: boolean }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const silent = Boolean(options?.silent);
      let skeletonTimer: number | undefined;

      if (!silent) {
        setIsDimmed(true);
        setFetchError(null);
        // 150ms anti-flash threshold: fast SQL filters dim briefly without flashing skeletons
        skeletonTimer = window.setTimeout(() => {
          setShowSkeleton(true);
        }, ANTI_FLASH_THRESHOLD_MS);
      }

      try {
        const qs = serializeQueryState(nextState);
        const res = await fetch(`/api/documents${qs ? `?${qs}` : ''}`, {
          cache: 'no-store',
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error('Unable to load documents right now.');
        }

        const data = (await res.json()) as {
          items: DashboardDocumentItem[];
          total: number;
          stats: DashboardStats;
          facets: FilterFacets;
          searchWarning?: string;
        };

        setItems(data.items);
        setTotalFiltered(data.total);
        setStats(data.stats);
        setFacets(data.facets);
        setSearchWarning(data.searchWarning);
        setFetchError(null);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        if (!silent) {
          setFetchError(
            err instanceof Error ? err.message : 'Unable to load documents right now.'
          );
        }
      } finally {
        if (skeletonTimer !== undefined) {
          window.clearTimeout(skeletonTimer);
        }
        if (!controller.signal.aborted && !silent) {
          setIsDimmed(false);
          setShowSkeleton(false);
        }
      }
    },
    []
  );

  const updateQueryState = React.useCallback(
    (patch: Partial<DashboardQueryState>) => {
      const next: DashboardQueryState = { ...queryStateRef.current, ...patch };
      queryStateRef.current = next;
      setQueryState(next);
      const qs = serializeQueryState(next);
      const nextUrl = qs ? `/dashboard?${qs}` : '/dashboard';
      window.history.replaceState(null, '', nextUrl);
      void fetchDocuments(next);
    },
    [fetchDocuments]
  );

  const clearAllFilters = React.useCallback(() => {
    updateQueryState({
      q: '',
      jobCategories: [],
      seniority: [],
      minExperience: undefined,
      maxExperience: undefined,
      skills: [],
      status: undefined,
      uploadedRange: undefined,
      page: 1,
    });
  }, [updateQueryState]);

  // Automatic 3-second polling ONLY while any visible document is processing
  const hasProcessingDocs = React.useMemo(
    () => items.some((doc) => doc.processingStatus === 'processing'),
    [items]
  );

  React.useEffect(() => {
    if (!hasProcessingDocs) {
      return;
    }

    const interval = window.setInterval(() => {
      void fetchDocuments(queryState, { silent: true });
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [hasProcessingDocs, queryState, fetchDocuments]);

  const handleRetry = React.useCallback(
    async (doc: DashboardDocumentItem) => {
      setRetryingIds((prev) => new Set(prev).add(doc.id));
      // Optimistically show processing right away
      setItems((prev) =>
        prev.map((row) =>
          row.id === doc.id
            ? { ...row, processingStatus: 'processing', errorMessage: null }
            : row
        )
      );

      try {
        const res = await fetch(`/api/documents/${doc.id}/retry`, {
          method: 'POST',
        });
        if (!res.ok) {
          throw new Error('Retry failed');
        }
      } catch {
        // Revert optimistic change if retry request fails
        setItems((prev) =>
          prev.map((row) =>
            row.id === doc.id ? doc : row
          )
        );
      } finally {
        setRetryingIds((prev) => {
          const next = new Set(prev);
          next.delete(doc.id);
          return next;
        });
      }
    },
    []
  );

  const handleDownload = React.useCallback(async (doc: DashboardDocumentItem) => {
    try {
      const res = await fetch(`/api/documents/${doc.id}/preview`, {
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => null)) as
        | DocumentPreviewPayload
        | { error?: string }
        | null;

      if (!res.ok || !data || !('downloadUrl' in data)) {
        throw new Error(
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : 'Unable to generate download link.'
        );
      }

      const link = window.document.createElement('a');
      link.href = data.downloadUrl;
      link.download = doc.fileName;
      link.rel = 'noopener noreferrer';
      window.document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'Unable to download original file.'
      );
    }
  }, []);

  const hasActiveFilters =
    Boolean(queryState.q.trim()) ||
    queryState.jobCategories.length > 0 ||
    queryState.seniority.length > 0 ||
    queryState.minExperience !== undefined ||
    queryState.maxExperience !== undefined ||
    queryState.skills.length > 0 ||
    queryState.uploadedRange !== undefined ||
    queryState.status !== undefined;

  return (
    <main className="mx-auto min-h-[calc(100vh-64px)] w-full max-w-[1360px] px-6 py-7 lg:px-8">
      {/* Header & stats bar matching Dashboard.dc.html */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-[family-name:var(--font-display)] text-[28px] font-semibold tracking-[-0.03em]">
            CV Library
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm text-[var(--t2)]">
            <span>
              <strong className="font-semibold text-[var(--t)]">
                {stats.totalCount}
              </strong>{' '}
              CVs in the library
            </span>
            {stats.newTodayCount > 0 ? (
              <span className="rounded-full bg-[var(--brs)] px-2.5 py-0.5 text-xs font-semibold text-[var(--br)]">
                {stats.newTodayCount} new today
              </span>
            ) : null}
            {stats.needsReviewCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  updateQueryState({
                    status:
                      queryState.status === 'needs_review' ? undefined : 'needs_review',
                    page: 1,
                  })
                }
                className="cursor-pointer text-left text-sm font-medium text-[var(--warn)] hover:underline"
              >
                · {stats.needsReviewCount} need a quick check
              </button>
            ) : null}
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setUploadModalOpen(true)}
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload CVs
        </Button>
      </div>

      <FilterToolbar state={queryState} facets={facets} onUpdate={updateQueryState} />

      <ActiveFilterChips
        state={queryState}
        shownCount={items.length}
        totalFiltered={totalFiltered}
        totalLibrary={stats.totalCount}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        onUpdate={updateQueryState}
        onClearAll={clearAllFilters}
      />

      {searchWarning ? (
        <div
          role="status"
          className="mb-3 flex items-center gap-2.5 rounded-xl border border-[var(--warn)]/35 bg-[var(--warn-bg)] px-4 py-2.5 text-xs font-medium text-[var(--warn)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{searchWarning}</span>
        </div>
      ) : null}

      {fetchError ? (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[var(--dg)]/40 bg-[var(--dg-bg)] px-4 py-3 text-sm text-[var(--dg)]"
        >
          <span>{fetchError}</span>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void fetchDocuments(queryState)}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {showSkeleton ? (
        viewMode === 'list' ? (
          <ListViewSkeleton rows={Math.min(queryState.limit, 10)} />
        ) : (
          <CardViewSkeleton cards={6} />
        )
      ) : items.length === 0 ? (
        stats.totalCount === 0 && !hasActiveFilters ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--b2)] bg-[var(--s)] px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brs)] text-[var(--br)]">
              <Inbox className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-lg font-semibold">
              No CVs uploaded yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-[var(--t2)]">
              Upload candidate CVs in batch or wait for submissions from the public
              Careers portal.
            </p>
            <Button
              type="button"
              variant="primary"
              className="mt-5"
              onClick={() => setUploadModalOpen(true)}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload CVs
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--b)] bg-[var(--s)] px-6 py-16 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--s3)] text-[var(--t3)]">
              <FileSearch className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-lg font-semibold">
              No CVs match your filters or search
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-[var(--t2)]">
              Try broadening your experience range, removing a filter chip, or clearing
              the search bar.
            </p>
            <Button
              type="button"
              variant="secondary"
              className="mt-5"
              onClick={clearAllFilters}
            >
              Clear all filters
            </Button>
          </div>
        )
      ) : (
        <>
          {viewMode === 'list' ? (
            <DocumentListView
              items={items}
              dimmed={isDimmed}
              retryingIds={retryingIds}
              onRetry={(doc) => void handleRetry(doc)}
              onEditTags={(doc) => setEditingDocId(doc.id)}
              onDownload={(doc) => void handleDownload(doc)}
              onDelete={(doc) =>
                setDeletingTarget({
                  id: doc.id,
                  displayName: doc.candidateName || doc.fileName,
                  fileName: doc.fileName,
                })
              }
            />
          ) : (
            <DocumentCardView
              items={items}
              dimmed={isDimmed}
              retryingIds={retryingIds}
              onRetry={(doc) => void handleRetry(doc)}
              onEditTags={(doc) => setEditingDocId(doc.id)}
              onDownload={(doc) => void handleDownload(doc)}
              onDelete={(doc) =>
                setDeletingTarget({
                  id: doc.id,
                  displayName: doc.candidateName || doc.fileName,
                  fileName: doc.fileName,
                })
              }
            />
          )}

          <PaginationBar
            page={queryState.page}
            limit={queryState.limit}
            total={totalFiltered}
            disabled={isDimmed}
            onPageChange={(page) => updateQueryState({ page })}
            onLimitChange={(limit) => updateQueryState({ limit, page: 1 })}
          />
        </>
      )}

      <HrUploadModal
        open={uploadModalOpen}
        onOpenChange={setUploadModalOpen}
        onDocumentsChanged={() => void fetchDocuments(queryState, { silent: true })}
      />

      <EditTagsDrawer
        open={editingDocId !== null}
        onOpenChange={(open) => {
          if (!open) setEditingDocId(null);
        }}
        documentId={editingDocId}
        onOptimisticSave={(updated) => {
          rollbackItemsRef.current = items;
          setItems((prev) =>
            prev.map((row) =>
              row.id === updated.id ? toDashboardItem(updated) : row
            )
          );
        }}
        onRollback={() => {
          if (rollbackItemsRef.current) {
            setItems(rollbackItemsRef.current);
            rollbackItemsRef.current = null;
          }
        }}
        onSaved={(updated) => {
          rollbackItemsRef.current = null;
          setItems((prev) =>
            prev.map((row) =>
              row.id === updated.id ? toDashboardItem(updated) : row
            )
          );
          void fetchDocuments(queryStateRef.current, { silent: true });
        }}
      />

      <DeleteConfirmModal
        open={deletingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
        target={deletingTarget}
        onDeleted={(deletedId) => {
          setItems((prev) => prev.filter((row) => row.id !== deletedId));
          setTotalFiltered((t) => Math.max(0, t - 1));
          setStats((s) => ({
            ...s,
            totalCount: Math.max(0, s.totalCount - 1),
          }));
          void fetchDocuments(queryStateRef.current, { silent: true });
        }}
      />
    </main>
  );
}
