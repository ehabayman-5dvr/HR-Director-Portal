'use client';

import * as React from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Minus,
  Plus,
  RotateCw,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { CvDetailDocument } from '@/lib/document-types';
import { formatFileSize } from '@/lib/document-types';
import type { DocumentPreviewPayload } from '@/lib/preview';

interface CvDocumentViewerProps {
  document: Pick<CvDetailDocument, 'id' | 'fileName' | 'fileType' | 'fileSizeBytes'>;
  onDownloadUrlReady?: (url: string) => void;
}

function getFileBadgeMeta(fileType: string): { label: string; bg: string } {
  const normalized = fileType.toLowerCase();
  if (normalized === 'pdf') return { label: 'PDF', bg: '#D52A33' };
  if (normalized === 'docx') return { label: 'DOCX', bg: '#2563EB' };
  return { label: 'DOC', bg: '#475569' };
}

export function CvDocumentViewer({
  document,
  onDownloadUrlReady,
}: CvDocumentViewerProps) {
  const [payload, setPayload] = React.useState<DocumentPreviewPayload | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState(100);
  const [refreshTick, setRefreshTick] = React.useState(0);

  const onDownloadUrlReadyRef = React.useRef(onDownloadUrlReady);
  onDownloadUrlReadyRef.current = onDownloadUrlReady;

  React.useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetch(`/api/documents/${document.id}/preview`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | DocumentPreviewPayload
          | { error?: string }
          | null;

        if (!res.ok || !data || !('fileType' in data)) {
          const message =
            data && 'error' in data && typeof data.error === 'string'
              ? data.error
              : 'Unable to load CV preview.';
          throw new Error(message);
        }

        return data;
      })
      .then((data) => {
        setPayload(data);
        onDownloadUrlReadyRef.current?.(data.downloadUrl);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load CV preview.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [document.id, refreshTick]);

  const badge = getFileBadgeMeta(document.fileType);
  const isWordFormat =
    document.fileType.toLowerCase() === 'docx' ||
    document.fileType.toLowerCase() === 'doc';

  return (
    <section className="flex min-w-0 flex-[999_1_560px] p-5 sm:p-6 lg:px-8 lg:pb-8 lg:pt-5">
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--b)] bg-[var(--s3)]">
        {/* Viewer Toolbar matching CVView.dc.html */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--b)] bg-[var(--s)] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5 text-[13px] font-semibold text-[var(--t)]">
            <span
              className="grid h-8 w-[28px] flex-none place-items-end justify-center rounded pb-1 font-[family-name:var(--font-mono)] text-[7px] font-bold tracking-tight text-white"
              style={{ backgroundColor: badge.bg }}
            >
              {badge.label}
            </span>
            <span className="truncate">{document.fileName}</span>
            <span className="flex-none font-medium text-[var(--t3)]">
              · {formatFileSize(document.fileSizeBytes)}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--t3)]">
            {isWordFormat ? (
              <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-1.5 py-1">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(75, z - 10))}
                  disabled={zoom <= 75}
                  className="grid h-6 w-6 place-items-center rounded text-[var(--t2)] transition hover:bg-[var(--s3)] hover:text-[var(--t)] disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="min-w-[40px] text-center font-[family-name:var(--font-mono)] font-medium text-[var(--t)]">
                  {zoom}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(140, z + 10))}
                  disabled={zoom >= 140}
                  className="grid h-6 w-6 place-items-center rounded text-[var(--t2)] transition hover:bg-[var(--s3)] hover:text-[var(--t)] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {payload?.fileType === 'pdf' ? (
              <a
                href={payload.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2.5 font-medium text-[var(--t2)] transition hover:border-[var(--b2)] hover:text-[var(--t)]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Open tab</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              disabled={isLoading}
              aria-label="Refresh preview"
              title="Refresh preview"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-2.5 font-medium text-[var(--t2)] transition hover:border-[var(--b2)] hover:text-[var(--t)] disabled:opacity-50"
            >
              <RotateCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        {isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading document preview"
            className="flex flex-1 justify-center px-6 py-8"
          >
            <div className="w-full max-w-[760px] space-y-6 rounded bg-[var(--s)] p-10 shadow-md">
              <div className="space-y-2.5">
                <Skeleton className="h-8 w-56" />
                <Skeleton className="h-4 w-40" rounded="sm" />
                <Skeleton className="h-3.5 w-72" rounded="sm" />
              </div>
              <div className="space-y-3 pt-2">
                <Skeleton className="h-3 w-24" rounded="sm" />
                <Skeleton className="h-3.5 w-full" rounded="sm" />
                <Skeleton className="h-3.5 w-11/12" rounded="sm" />
                <Skeleton className="h-3.5 w-4/5" rounded="sm" />
              </div>
              <div className="space-y-3 pt-2">
                <Skeleton className="h-3 w-28" rounded="sm" />
                <Skeleton className="h-3.5 w-full" rounded="sm" />
                <Skeleton className="h-3.5 w-10/12" rounded="sm" />
                <Skeleton className="h-3.5 w-9/12" rounded="sm" />
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="max-w-md rounded-xl border border-[var(--dg)]/30 bg-[var(--s)] p-6 text-center shadow-sm">
              <AlertCircle
                className="mx-auto h-7 w-7 text-[var(--dg)]"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-[var(--t)]">
                Preview unavailable
              </h2>
              <p className="mt-1.5 text-sm text-[var(--t2)]">{error}</p>
              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--btn)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--btn-hover)]"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry preview
              </button>
            </div>
          </div>
        ) : payload?.fileType === 'pdf' ? (
          <div className="flex flex-1 flex-col">
            <iframe
              src={payload.previewUrl}
              title={`Preview of ${document.fileName}`}
              className="min-h-[680px] w-full flex-1 border-0 bg-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--b)] bg-[var(--s)] px-4 py-2 text-xs text-[var(--t3)]">
              <span>Signed preview links expire automatically after 5 minutes.</span>
              <button
                type="button"
                onClick={() => setRefreshTick((t) => t + 1)}
                className="font-semibold text-[var(--br)] hover:underline"
              >
                Refresh link
              </button>
            </div>
          </div>
        ) : payload?.fileType === 'docx' ? (
          <div className="flex flex-1 justify-center overflow-y-auto px-4 py-7 sm:px-6 sm:py-8">
            <article
              className="cv-docx-paper w-full max-w-[760px] self-start rounded bg-white px-7 py-9 shadow-[0_14px_32px_rgba(0,0,0,0.18)] sm:px-14 sm:py-12"
              style={{ fontSize: `${(13.5 * zoom) / 100}px` }}
              dangerouslySetInnerHTML={{
                __html:
                  payload.html.trim().length > 0
                    ? payload.html
                    : '<p>No formatted preview content could be extracted from this .docx file. Use Download CV to inspect the original document.</p>',
              }}
            />
          </div>
        ) : payload?.fileType === 'doc' ? (
          <div className="flex flex-1 flex-col items-center overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
            <div className="mb-4 flex w-full max-w-[760px] flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--b)] bg-[var(--s)] px-4 py-3 text-xs text-[var(--t2)]">
              <span>
                Legacy <strong>.doc</strong> preview shows extracted readable text. Download the original file for full formatting.
              </span>
              <a
                href={payload.downloadUrl}
                download={document.fileName}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--btn)] px-3 font-semibold text-white transition hover:bg-[var(--btn-hover)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download original .doc
              </a>
            </div>
            <article
              className="w-full max-w-[760px] self-center rounded bg-white px-7 py-9 font-sans leading-relaxed text-[#1D1D22] shadow-[0_14px_32px_rgba(0,0,0,0.18)] sm:px-14 sm:py-12"
              style={{ fontSize: `${(13.5 * zoom) / 100}px` }}
            >
              <pre className="m-0 whitespace-pre-wrap break-words font-sans">
                {payload.text.trim().length > 0
                  ? payload.text
                  : 'No readable text could be extracted from this legacy .doc file. Download the original file above to inspect it.'}
              </pre>
            </article>
          </div>
        ) : null}
      </div>
    </section>
  );
}
