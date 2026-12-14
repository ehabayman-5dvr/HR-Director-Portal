import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { requireHrApiUser } from '@/lib/auth';
import { isValidUuid } from '@/lib/document-mutations';
import { buildDocumentPreview } from '@/lib/preview';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireHrApiUser();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid document ID.' }, { status: 400 });
  }

  try {
    const rows = await db
      .select({
        id: documents.id,
        storageKey: documents.storageKey,
        fileName: documents.fileName,
        fileType: documents.fileType,
      })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    const doc = rows[0];
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const payload = await buildDocumentPreview(doc);
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error(`[documents/${id}/preview] Failed to build preview:`, err);
    return NextResponse.json(
      { error: 'Unable to load document preview right now.' },
      { status: 500 }
    );
  }
}
