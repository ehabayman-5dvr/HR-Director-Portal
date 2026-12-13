import crypto from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { validateCvFileBuffer } from '@/lib/file-validation';
import { processDocument } from '@/lib/ingestion';
import { checkAndRecordPublicUploadRateLimit } from '@/lib/rate-limit';
import { buildOriginalStorageKey, deleteFile, uploadFile } from '@/lib/storage';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const rateLimit = await checkAndRecordPublicUploadRateLimit(request.headers);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: 'Too many submissions from your network. Please try again later.',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: rateLimit.retryAfterSeconds
            ? { 'Retry-After': String(rateLimit.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const formData = await request.formData();
    const entries = formData.getAll('file');

    if (entries.length === 0) {
      return NextResponse.json({ error: 'Please select a CV file to upload.' }, { status: 400 });
    }

    if (entries.length > 1) {
      return NextResponse.json(
        { error: 'Please upload one CV file at a time.' },
        { status: 400 }
      );
    }

    const entry = entries[0];
    if (!(entry instanceof File)) {
      return NextResponse.json({ error: 'Invalid file upload payload.' }, { status: 400 });
    }

    const arrayBuffer = await entry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const validation = validateCvFileBuffer(entry.name, buffer);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const documentId = crypto.randomUUID();
    const storageKey = buildOriginalStorageKey(documentId, validation.fileType);

    await uploadFile(storageKey, buffer, validation.contentType);

    try {
      await db.insert(documents).values({
        id: documentId,
        uploadedByEmail: 'public:careers',
        source: 'careers_page',
        fileName: validation.sanitizedFileName,
        fileType: validation.fileType,
        fileSizeBytes: validation.sizeBytes,
        storageKey,
        processingStatus: 'processing',
      });
    } catch (dbErr) {
      await deleteFile(storageKey).catch(() => {});
      console.error('[public/upload] Failed to persist document row:', dbErr);
      return NextResponse.json(
        { error: 'Unable to save your submission right now. Please try again.' },
        { status: 500 }
      );
    }

    after(async () => {
      await processDocument(documentId);
    });

    // Public response intentionally omits documentId, reference numbers, and internal AI states.
    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (err) {
    console.error('[public/upload] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Unable to upload your CV right now. Please try again.' },
      { status: 500 }
    );
  }
}
