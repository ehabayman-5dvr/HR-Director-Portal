import crypto from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { requireHrApiUser } from '@/lib/auth';
import { validateCvFileBuffer } from '@/lib/file-validation';
import { processDocument } from '@/lib/ingestion';
import { buildOriginalStorageKey, deleteFile, uploadFile } from '@/lib/storage';

export const runtime = 'nodejs';

export interface HrUploadFileResult {
  fileName: string;
  ok: boolean;
  id?: string;
  processingStatus?: 'processing';
  error?: string;
}

export async function POST(request: Request) {
  const auth = await requireHrApiUser();
  if (auth.errorResponse) {
    return auth.errorResponse;
  }

  try {
    const formData = await request.formData();
    const rawEntries = [...formData.getAll('files'), ...formData.getAll('file')];
    const files = rawEntries.filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Please select at least one CV file to upload.' },
        { status: 400 }
      );
    }

    const results: HrUploadFileResult[] = [];
    const queuedIds: string[] = [];

    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const validation = validateCvFileBuffer(file.name, buffer);

      if (!validation.ok) {
        results.push({
          fileName: file.name,
          ok: false,
          error: validation.error,
        });
        continue;
      }

      const documentId = crypto.randomUUID();
      const storageKey = buildOriginalStorageKey(documentId, validation.fileType);

      try {
        await uploadFile(storageKey, buffer, validation.contentType);

        try {
          await db.insert(documents).values({
            id: documentId,
            uploadedByEmail: auth.user.email,
            source: 'hr_dashboard',
            fileName: validation.sanitizedFileName,
            fileType: validation.fileType,
            fileSizeBytes: validation.sizeBytes,
            storageKey,
            processingStatus: 'processing',
          });
        } catch (dbErr) {
          await deleteFile(storageKey).catch(() => {});
          throw dbErr;
        }

        queuedIds.push(documentId);
        results.push({
          fileName: validation.sanitizedFileName,
          ok: true,
          id: documentId,
          processingStatus: 'processing',
        });
      } catch (err) {
        console.error(`[documents/upload] Failed for "${file.name}":`, err);
        results.push({
          fileName: file.name,
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to store uploaded file.',
        });
      }
    }

    if (queuedIds.length === 0) {
      return NextResponse.json(
        {
          error: results[0]?.error ?? 'No valid CV files were uploaded.',
          results,
        },
        { status: 400 }
      );
    }

    after(async () => {
      await Promise.allSettled(queuedIds.map((id) => processDocument(id)));
    });

    return NextResponse.json({ results }, { status: 202 });
  } catch (err) {
    console.error('[documents/upload] Unexpected error:', err);
    return NextResponse.json(
      { error: 'Unable to process uploaded files right now.' },
      { status: 500 }
    );
  }
}
