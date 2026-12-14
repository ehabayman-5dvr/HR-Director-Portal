'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowLeft, ArrowUp, X } from 'lucide-react';
import { CvDocumentViewer } from '@/components/cv/cv-document-viewer';
import { CvProfileSidebar } from '@/components/cv/cv-profile-sidebar';
import { DeleteConfirmModal } from '@/components/cv/delete-confirm-modal';
import { EditTagsDrawer } from '@/components/cv/edit-tags-drawer';
import type { CvDetailDocument, CvNeighborNavigation } from '@/lib/document-types';
import type { DocumentPreviewPayload } from '@/lib/preview';

interface CvDetailClientProps {
  initialDocument: CvDetailDocument;
  navigation: CvNeighborNavigation;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

export function CvDetailClient({
  initialDocument,
  navigation,
}: CvDetailClientProps) {
  const router = useRouter();
  const [doc, setDoc] = React.useState<CvDetailDocument>(initialDocument);
  const [downloadUrl, setDownloadUrl] = React.useState<string | null>(null);
  const [isLoadingDownload, setIsLoadingDownload] = React.useState(false);
  const [isReanalyzing, setIsReanalyzing] = React.useState(false);
  const [reanalyzeError, setReanalyzeError] = React.useState<string | null>(null);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  React.useEffect(() => {
    setDoc(initialDocument);
    setDownloadUrl(null);
    setIsReanalyzing(false);
    setReanalyzeError(null);
  }, [initialDocument]);

  React.useEffect(() => {
    if (doc.processingStatus !== 'processing') {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/documents/${doc.id}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json().catch(() => null)) as
          | { document?: CvDetailDocument }
          | null;
        if (!cancelled && data?.document && data.document.processingStatus !== 'processing') {
          setDoc(data.document);
          setIsReanalyzing(false);
          router.refresh();
        }
      } catch {
        // Retry on next poll tick
      }
    };

    const interval = window.setInterval(() => {
      void poll();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [doc.id, doc.processingStatus, router]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (editOpen || deleteOpen) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      if ((event.key === 'ArrowUp' || event.key === 'k') && navigation.prevId) {
        event.preventDefault();
        router.push(`/cv/${navigation.prevId}`);
      } else if ((event.key === 'ArrowDown' || event.key === 'j') && navigation.nextId) {
        event.preventDefault();
        router.push(`/cv/${navigation.nextId}`);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        router.push('/dashboard');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteOpen, editOpen, navigation.prevId, navigation.nextId, router]);

  const triggerDownload = React.useCallback(
    (url: string) => {
      const link = window.document.createElement('a');
      link.href = url;
      link.download = doc.fileName;
      link.rel = 'noopener noreferrer';
      window.document.body.appendChild(link);
      link.click();
      link.remove();
    },
    [doc.fileName]
  );

  const handleDownload = React.useCallback(async () => {
    if (downloadUrl) {
      triggerDownload(downloadUrl);
      return;
    }

    setIsLoadingDownload(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}/preview`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error('Unable to generate download link.');
      }
      const data = (await res.json()) as DocumentPreviewPayload;
      setDownloadUrl(data.downloadUrl);
      triggerDownload(data.downloadUrl);
    } catch (err) {
      console.error('[cv-detail] Download failed:', err);
    } finally {
      setIsLoadingDownload(false);
    }
  }, [doc.id, downloadUrl, triggerDownload]);

  const handleReanalyze = React.useCallback(async () => {
    if (isReanalyzing || doc.processingStatus === 'processing') return;

    setIsReanalyzing(true);
    setReanalyzeError(null);
    const previousDoc = doc;

    setDoc((prev) => ({
      ...prev,
      processingStatus: 'processing',
      errorMessage: null,
    }));

    try {
      const res = await fetch(`/api/documents/${doc.id}/retry`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? 'Unable to start re-analysis right now.');
      }
    } catch (err) {
      setDoc(previousDoc);
      setIsReanalyzing(false);
      setReanalyzeError(
        err instanceof Error ? err.message : 'Unable to start re-analysis right now.'
      );
    }
  }, [doc, isReanalyzing]);

  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col bg-[var(--bg)]">
      {/* 64px Sub-Header matching CVView.dc.html */}
      <header className="flex h-16 flex-none items-center justify-between border-b border-[var(--b)] bg-[var(--s)] px-5 sm:px-8">
        <div className="flex items-center gap-1.5 text-[13px] text-[var(--t3)]">
          <Link
            href="/dashboard"
            prefetch={false}
            className="mr-2.5 inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--b)] bg-[var(--s2)] pl-2 pr-3 text-[13.5px] font-semibold text-[var(--t)] transition hover:border-[var(--b2)] hover:text-[var(--br)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to library</span>
          </Link>

          <button
            type="button"
            aria-label="Previous CV"
            title="Previous CV (↑ or K)"
            disabled={!navigation.prevId}
            onClick={() => {
              if (navigation.prevId) {
                router.push(`/cv/${navigation.prevId}`);
              }
            }}
            className="grid h-8 w-8 place-items-center rounded-md text-[var(--t2)] transition hover:bg-[var(--s2)] hover:text-[var(--t)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Next CV"
            title="Next CV (↓ or J)"
            disabled={!navigation.nextId}
            onClick={() => {
              if (navigation.nextId) {
                router.push(`/cv/${navigation.nextId}`);
              }
            }}
            className="grid h-8 w-8 place-items-center rounded-md text-[var(--t2)] transition hover:bg-[var(--s2)] hover:text-[var(--t)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="ml-1 tabular-nums">
            {navigation.index} of {navigation.total}
          </span>
        </div>

        <Link
          href="/dashboard"
          prefetch={false}
          aria-label="Close"
          title="Close (Esc)"
          className="grid h-9 w-9 place-items-center rounded-lg text-[var(--t2)] transition hover:bg-[var(--s2)] hover:text-[var(--t)]"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </Link>
      </header>

      {/* Split Screen Workspace */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-wrap">
        <CvProfileSidebar
          document={doc}
          isLoadingDownload={isLoadingDownload}
          isReanalyzing={isReanalyzing}
          reanalyzeError={reanalyzeError}
          onDownload={handleDownload}
          onEditTags={() => setEditOpen(true)}
          onReanalyze={() => void handleReanalyze()}
          onDelete={() => setDeleteOpen(true)}
        />
        <CvDocumentViewer document={doc} onDownloadUrlReady={setDownloadUrl} />
      </div>

      <EditTagsDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        documentId={doc.id}
        initialDocument={doc}
        onOptimisticSave={setDoc}
        onSaved={(updated) => {
          setDoc(updated);
          router.refresh();
        }}
        onRollback={setDoc}
      />

      <DeleteConfirmModal
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        target={{
          id: doc.id,
          displayName: doc.candidateName?.trim() || doc.fileName,
          fileName: doc.fileName,
        }}
        onDeleted={() => {
          router.push('/dashboard');
          router.refresh();
        }}
      />
    </div>
  );
}
