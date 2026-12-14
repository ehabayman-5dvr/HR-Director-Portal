import { eq } from 'drizzle-orm';
import { after, NextResponse } from 'next/server';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { buildCompositeEmbeddingText, embedText } from '@/lib/ai';
import { requireHrApiUser } from '@/lib/auth';
import {
  buildDocumentPatchUpdate,
  DocumentPatchSchema,
  executePermanentDelete,
  isValidUuid,
} from '@/lib/document-mutations';
import { deleteFile } from '@/lib/storage';

export const runtime = 'nodejs';

const DOCUMENT_DETAIL_SELECT = {
  id: documents.id,
  uploadedByEmail: documents.uploadedByEmail,
  source: documents.source,
  fileName: documents.fileName,
  fileType: documents.fileType,
  fileSizeBytes: documents.fileSizeBytes,
  processingStatus: documents.processingStatus,
  errorMessage: documents.errorMessage,
  candidateName: documents.candidateName,
  currentTitle: documents.currentTitle,
  candidateEmail: documents.candidateEmail,
  candidatePhone: documents.candidatePhone,
  education: documents.education,
  location: documents.location,
  jobCategories: documents.jobCategories,
  seniorityLevel: documents.seniorityLevel,
  experienceYears: documents.experienceYears,
  skills: documents.skills,
  languages: documents.languages,
  summary: documents.summary,
  confidence: documents.confidence,
  needsReview: documents.needsReview,
  reviewReasons: documents.reviewReasons,
  editedFields: documents.editedFields,
  uploadedAt: documents.uploadedAt,
  updatedAt: documents.updatedAt,
};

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
      .select(DOCUMENT_DETAIL_SELECT)
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    if (!rows[0]) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    return NextResponse.json({ document: rows[0] }, { status: 200 });
  } catch (err) {
    console.error(`[documents/${id}] GET failed:`, err);
    return NextResponse.json(
      { error: 'Unable to load document details.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = DocumentPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Validation failed.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json(
      { error: 'No valid fields provided for update.' },
      { status: 400 }
    );
  }

  try {
    const existingRows = await db
      .select({
        id: documents.id,
        candidateName: documents.candidateName,
        currentTitle: documents.currentTitle,
        jobCategories: documents.jobCategories,
        seniorityLevel: documents.seniorityLevel,
        skills: documents.skills,
        languages: documents.languages,
        summary: documents.summary,
        processingStatus: documents.processingStatus,
        needsReview: documents.needsReview,
        reviewReasons: documents.reviewReasons,
        editedFields: documents.editedFields,
      })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const plan = buildDocumentPatchUpdate(existing, parsed.data);

    const updatedRows = await db
      .update(documents)
      .set(plan.updateSet)
      .where(eq(documents.id, id))
      .returning(DOCUMENT_DETAIL_SELECT);

    const updated = updatedRows[0];
    if (!updated) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    if (plan.shouldReembed) {
      const compositeText = buildCompositeEmbeddingText(plan.mergedForEmbedding);
      if (compositeText.length > 0) {
        after(async () => {
          try {
            const vector = await embedText(compositeText);
            await db
              .update(documents)
              .set({
                summaryEmbedding: vector,
                updatedAt: new Date(),
              })
              .where(eq(documents.id, id));
          } catch (embedErr) {
            console.error(
              `[documents/${id}] Background re-embedding after PATCH failed:`,
              embedErr
            );
          }
        });
      }
    }

    return NextResponse.json({ document: updated }, { status: 200 });
  } catch (err) {
    console.error(`[documents/${id}] PATCH failed:`, err);
    return NextResponse.json(
      { error: 'Unable to save document changes right now.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const existingRows = await db
      .select({
        id: documents.id,
        storageKey: documents.storageKey,
      })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    await executePermanentDelete(existing, {
      deleteStorageFile: deleteFile,
      deleteDbRow: async (docId) => {
        await db.delete(documents).where(eq(documents.id, docId));
      },
    });

    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    console.error(`[documents/${id}] DELETE failed:`, err);
    return NextResponse.json(
      { error: 'Unable to permanently delete this CV right now.' },
      { status: 500 }
    );
  }
}
