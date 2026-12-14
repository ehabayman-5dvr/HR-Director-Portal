import { desc } from 'drizzle-orm';
import { db } from '@/db';
import { documents } from '@/db/schema';
import { DashboardUploadTrigger } from '@/components/upload/dashboard-upload-trigger';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const recentDocs = await db
    .select({
      id: documents.id,
      fileName: documents.fileName,
      candidateName: documents.candidateName,
      processingStatus: documents.processingStatus,
      source: documents.source,
      uploadedAt: documents.uploadedAt,
    })
    .from(documents)
    .orderBy(desc(documents.uploadedAt))
    .limit(10);

  return (
    <main className="mx-auto max-w-[1360px] px-6 py-7 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-[family-name:var(--font-display)] text-[28px] font-semibold tracking-[-0.03em]">
            CV Library
          </h1>
          <p className="mt-1.5 text-sm text-[var(--t2)]">
            Upload CVs in batch or review incoming candidate submissions. Full filter
            table, card view, and semantic search arrive in Slice 003.
          </p>
        </div>

        <DashboardUploadTrigger />
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--b)] bg-[var(--s)] p-4">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]">
          <span>Recent Uploads ({recentDocs.length})</span>
          <span>Live Pipeline Preview</span>
        </div>

        {recentDocs.length === 0 ? (
          <p className="m-0 py-8 text-center text-sm text-[var(--t3)]">
            No CVs uploaded yet. Click <strong>Upload CVs</strong> above to test HR
            batch ingestion.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-[var(--b)] p-0">
            {recentDocs.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--t)]">
                    {doc.candidateName || doc.fileName}
                  </span>
                  {doc.candidateName ? (
                    <span className="ml-2 text-xs text-[var(--t3)]">{doc.fileName}</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-md bg-[var(--s2)] px-2 py-0.5 font-mono text-[var(--t3)]">
                    {doc.source === 'careers_page' ? 'Careers' : 'HR'}
                  </span>
                  <span className="rounded-full bg-[var(--s3)] px-2.5 py-0.5 font-semibold text-[var(--t2)]">
                    {doc.processingStatus}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
