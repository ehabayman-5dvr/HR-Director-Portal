'use client';

import * as React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DASHBOARD_VIEW_COOKIE,
  readDashboardViewCookieFromString,
  type DashboardViewMode,
} from '@/lib/dashboard-view';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

export const LIST_GRID_COLUMNS =
  'grid-cols-[minmax(0,2.3fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,0.95fr)_132px]';

export function ListViewSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="overflow-x-auto rounded-2xl border border-[var(--b)] bg-[var(--s)]"
    >
      <span className="sr-only">Loading CVs…</span>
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
          {Array.from({ length: rows }, (_, i) => (
            <div
              key={i}
              className={`grid ${LIST_GRID_COLUMNS} items-center gap-3 px-4 py-3`}
            >
              <div className="flex items-center gap-3">
                <Skeleton rounded="full" className="h-9 w-9 shrink-0" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-3.5 w-28" />
              <Skeleton rounded="full" className="h-6 w-20" />
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-3.5 w-10" />
                <Skeleton rounded="full" className="h-1 w-14" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton rounded="full" className="h-6 w-20" />
              <div className="flex justify-end gap-1">
                <Skeleton className="h-8 w-8" />
                <Skeleton className="h-8 w-8" />
                <Skeleton className="h-8 w-8" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CardViewSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
    >
      <span className="sr-only">Loading CVs…</span>
      {Array.from({ length: cards }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-2xl border border-[var(--b)] bg-[var(--s)] p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Skeleton rounded="full" className="h-10 w-10 shrink-0" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <Skeleton className="h-5 w-11" />
          </div>
          <div className="flex gap-2">
            <Skeleton rounded="full" className="h-6 w-24" />
            <Skeleton rounded="full" className="h-6 w-16" />
            <Skeleton rounded="full" className="h-6 w-14" />
          </div>
          <div className="flex gap-1.5">
            <Skeleton className="h-6 w-14" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-12" />
          </div>
          <div className="flex items-center justify-between border-t border-[var(--b)] pt-3">
            <Skeleton rounded="full" className="h-6 w-24" />
            <div className="flex gap-1">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardPageSkeleton({
  viewMode = 'list',
}: {
  viewMode?: DashboardViewMode;
}) {
  const [resolvedView, setResolvedView] =
    React.useState<DashboardViewMode>(viewMode);

  useIsomorphicLayoutEffect(() => {
    const fromCookie = readDashboardViewCookieFromString(window.document.cookie);
    if (fromCookie) {
      setResolvedView(fromCookie);
      return;
    }
    try {
      const legacy = window.localStorage.getItem(DASHBOARD_VIEW_COOKIE);
      if (legacy === 'card' || legacy === 'list') {
        setResolvedView(legacy);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [viewMode]);

  return (
    <main
      role="status"
      aria-busy="true"
      className="mx-auto min-h-[calc(100vh-64px)] w-full max-w-[1360px] px-6 py-7 lg:px-8"
    >
      <span className="sr-only">Loading CV Library…</span>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-5 w-72" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--b)] bg-[var(--s)] p-2.5">
        <Skeleton className="h-10 min-w-[260px] flex-1" />
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-28" />
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-24" />
      </div>

      <div className="mt-3.5 mb-3 flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-44" />
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-20" />
        </div>
      </div>

      {resolvedView === 'card' ? (
        <CardViewSkeleton cards={6} />
      ) : (
        <ListViewSkeleton rows={10} />
      )}
    </main>
  );
}
