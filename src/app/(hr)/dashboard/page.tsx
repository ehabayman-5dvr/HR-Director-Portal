import { DashboardClient } from '@/components/dashboard/dashboard-client';
import type { DashboardQueryState } from '@/components/dashboard/filter-toolbar';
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
  const rawParams = await searchParams;
  const parsed = parseDocumentSearchParams(rawParams);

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
      initialWarning={searchResult.searchWarning}
    />
  );
}
