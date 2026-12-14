import { NextResponse, type NextRequest } from 'next/server';
import { requireHrApiUser } from '@/lib/auth';
import {
  executeDocumentSearch,
  getDashboardStats,
  getFilterFacets,
  parseDocumentSearchParams,
} from '@/lib/search';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await requireHrApiUser();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const params = parseDocumentSearchParams(request.nextUrl.searchParams);

    const [searchResult, stats, facets] = await Promise.all([
      executeDocumentSearch(params),
      getDashboardStats(),
      getFilterFacets(),
    ]);

    return NextResponse.json(
      {
        ...searchResult,
        stats,
        facets,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    console.error('[api/documents] GET failed:', err);
    return NextResponse.json(
      { error: 'Unable to load documents right now.' },
      { status: 500 }
    );
  }
}
