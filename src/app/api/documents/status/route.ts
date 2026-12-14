import { inArray } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { requireHrApiUser } from '@/lib/auth';

export const runtime = 'nodejs';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const auth = await requireHrApiUser();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const rawIds = request.nextUrl.searchParams.get('ids') ?? '';
  const validIds = Array.from(
    new Set(
      rawIds
        .split(',')
        .map((part) => part.trim())
        .filter((part) => UUID_REGEX.test(part))
    )
  ).slice(0, 50);

  if (validIds.length === 0) {
    return NextResponse.json(
      { items: [] },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const items = await db
      .select({
        id: documents.id,
        fileName: documents.fileName,
        candidateName: documents.candidateName,
        processingStatus: documents.processingStatus,
        errorMessage: documents.errorMessage,
        needsReview: documents.needsReview,
        reviewReasons: documents.reviewReasons,
      })
      .from(documents)
      .where(inArray(documents.id, validIds));

    return NextResponse.json(
      { items },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[documents/status] Query failed:', err);
    return NextResponse.json(
      { error: 'Unable to fetch document statuses.' },
      { status: 500 }
    );
  }
}
