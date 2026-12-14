import { eq } from 'drizzle-orm';
import { after, NextResponse } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { requireHrApiUser } from '@/lib/auth';
import { processDocument } from '@/lib/ingestion';

export const runtime = 'nodejs';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireHrApiUser();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Invalid document ID.' }, { status: 400 });
  }

  try {
    const existing = await db
      .select({ id: documents.id })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    if (!existing[0]) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    await db
      .update(documents)
      .set({
        processingStatus: 'processing',
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, id));

    after(async () => {
      await processDocument(id);
    });

    return NextResponse.json(
      { id, processingStatus: 'processing' },
      { status: 202 }
    );
  } catch (err) {
    console.error(`[documents/${id}/retry] Failed:`, err);
    return NextResponse.json(
      { error: 'Unable to queue retry right now.' },
      { status: 500 }
    );
  }
}
