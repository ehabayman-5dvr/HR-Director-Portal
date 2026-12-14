import { desc, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { CvDetailClient } from '@/components/cv/cv-detail-client';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { isValidUuid } from '@/lib/document-mutations';
import type { CvDetailDocument, CvNeighborNavigation } from '@/lib/document-types';

export const dynamic = 'force-dynamic';

export default async function CvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const [docRows, orderedIdRows] = await Promise.all([
    db
      .select({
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
      })
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1),
    db
      .select({ id: documents.id })
      .from(documents)
      .orderBy(desc(documents.uploadedAt), desc(documents.id)),
  ]);

  const row = docRows[0];
  if (!row) {
    notFound();
  }

  const currentIdx = orderedIdRows.findIndex((item) => item.id === id);
  const total = orderedIdRows.length;
  const navigation: CvNeighborNavigation = {
    prevId: currentIdx > 0 ? (orderedIdRows[currentIdx - 1]?.id ?? null) : null,
    nextId:
      currentIdx >= 0 && currentIdx < total - 1
        ? (orderedIdRows[currentIdx + 1]?.id ?? null)
        : null,
    index: currentIdx >= 0 ? currentIdx + 1 : 1,
    total: total > 0 ? total : 1,
  };

  const serializedDoc: CvDetailDocument = {
    ...row,
    uploadedAt: row.uploadedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };

  return <CvDetailClient initialDocument={serializedDoc} navigation={navigation} />;
}
