import { cookies } from 'next/headers';
import { DashboardClient } from '@/components/dashboard/dashboard-client';
import type { DashboardQueryState } from '@/components/dashboard/filter-toolbar';
import {
  DASHBOARD_VIEW_COOKIE,
  parseDashboardViewMode,
} from '@/lib/dashboard-view';
import {
  executeDocumentSearch,
  getDashboardStats,
  getFilterFacets,
  parseDocumentSearchParams,
} from '@/lib/search';

export const dynamic = 'force-dynamic';

interface DashboardPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [rawParams, cookieStore] = await Promise.all([searchParams, cookies()]);
  const parsed = parseDocumentSearchParams(rawParams);
  const initialViewMode = parseDashboardViewMode(
    cookieStore.get(DASHBOARD_VIEW_COOKIE)?.value
  );

  const [searchResult, stats, facets] = await Promise.all([
    executeDocumentSearch(parsed),
    getDashboardStats(),
    getFilterFacets(),
  ]);

  const initialState: DashboardQueryState = {
    q: parsed.q ?? '',
    jobCategories: parsed.jobCategories,
    seniority: parsed.seniority,
    minExperience: parsed.minExperience,
    maxExperience: parsed.maxExperience,
    skills: parsed.skills,
    status: parsed.status,
    uploadedRange: parsed.uploadedRange,
    sort: parsed.sort,
    page: parsed.page,
    limit: parsed.limit,
  };

  return (
    <DashboardClient
      initialItems={searchResult.items}
      initialTotal={searchResult.total}
      initialStats={stats}
      initialFacets={facets}
      initialState={initialState}
      initialViewMode={initialViewMode}
      initialWarning={searchResult.searchWarning}
    />
  );
}
