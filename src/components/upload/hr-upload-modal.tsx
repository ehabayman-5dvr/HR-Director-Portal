'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  getExtension,
  validateCvFileClient,
  type SupportedFileType,
} from '@/lib/file-validation';
import { cn } from '@/lib/utils';

const ACCEPT_ATTR =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_CONCURRENT_UPLOADS = 3;
const STATUS_POLL_INTERVAL_MS = 2500;

type UploadState = 'queued' | 'uploading' | 'uploaded' | 'rejected' | 'upload_error';
type AiStatus = 'processing' | 'completed' | 'needs_review' | 'failed';

interface UploadQueueItem {
  localId: string;
  file?: File;
  fileName: string;
  sizeBytes: number;
  fileType: SupportedFileType | null;
  uploadState: UploadState;
  uploadPct: number;
  documentId?: string;
  aiStatus?: AiStatus;
  candidateName?: string | null;
  reviewReasons?: string[];
  error?: string | null;
}

interface StatusPollItem {
  id: string;
  fileName: string;
  candidateName: string | null;
  processingStatus: AiStatus;
  errorMessage: string | null;
  needsReview: boolean;
  reviewReasons: string[];
}

interface HrUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDocumentsChanged?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function HrUploadModal({
  open,
  onOpenChange,
  onDocumentsChanged,
}: HrUploadModalProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const activeXhrsRef = React.useRef<Map<string, XMLHttpRequest>>(new Map());
  const inFlightUploadsRef = React.useRef<Set<string>>(new Set());

  const [isDragging, setIsDragging] = React.useState(false);
  const [queue, setQueue] = React.useState<UploadQueueItem[]>([]);

  React.useEffect(() => {
    const activeXhrs = activeXhrsRef.current;
    return () => {
      activeXhrs.forEach((xhr) => xhr.abort());
      activeXhrs.clear();
    };
  }, []);

  const updateItem = React.useCallback(
    (localId: string, updater: (prev: UploadQueueItem) => UploadQueueItem) => {
      setQueue((prev) =>
        prev.map((item) => (item.localId === localId ? updater(item) : item))
      );
    },
    []
  );

  const startSingleUpload = React.useCallback(
    (item: UploadQueueItem) => {
      if (!item.file || inFlightUploadsRef.current.has(item.localId)) {
        return;
      }

      inFlightUploadsRef.current.add(item.localId);
      updateItem(item.localId, (prev) => ({
        ...prev,
        uploadState: 'uploading',
        uploadPct: 0,
        error: null,
      }));

      const formData = new FormData();
      formData.append('files', item.file);

      const xhr = new XMLHttpRequest();
      activeXhrsRef.current.set(item.localId, xhr);

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          updateItem(item.localId, (prev) => ({ ...prev, uploadPct: pct }));
        }
      });

      xhr.addEventListener('load', () => {
        activeXhrsRef.current.delete(item.localId);
        inFlightUploadsRef.current.delete(item.localId);

        let payload: {
          error?: string;
          results?: {
            ok: boolean;
            id?: string;
            processingStatus?: AiStatus;
            error?: string;
          }[];
        } | null = null;

        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          payload = null;
        }

        const firstResult = payload?.results?.[0];
        if (xhr.status >= 200 && xhr.status < 300 && firstResult?.ok && firstResult.id) {
          updateItem(item.localId, (prev) => ({
            ...prev,
            uploadState: 'uploaded',
            uploadPct: 100,
            documentId: firstResult.id,
            aiStatus: firstResult.processingStatus ?? 'processing',
            error: null,
          }));
          onDocumentsChanged?.();
          return;
        }

        updateItem(item.localId, (prev) => ({
          ...prev,
          uploadState: 'upload_error',
          error:
            firstResult?.error ??
            payload?.error ??
            'Upload failed. Please check the file and try again.',
        }));
      });

      xhr.addEventListener('error', () => {
        activeXhrsRef.current.delete(item.localId);
        inFlightUploadsRef.current.delete(item.localId);
        updateItem(item.localId, (prev) => ({
          ...prev,
          uploadState: 'upload_error',
          error: 'Network error while uploading.',
        }));
      });

      xhr.addEventListener('abort', () => {
        activeXhrsRef.current.delete(item.localId);
        inFlightUploadsRef.current.delete(item.localId);
      });

      xhr.open('POST', '/api/documents/upload');
      xhr.send(formData);
    },
    [onDocumentsChanged, updateItem]
  );

  // Pump queued files up to MAX_CONCURRENT_UPLOADS
  React.useEffect(() => {
    const uploadingCount = queue.filter((i) => i.uploadState === 'uploading').length;
    const availableSlots = MAX_CONCURRENT_UPLOADS - uploadingCount;
    if (availableSlots <= 0) return;

    const nextQueued = queue
      .filter((i) => i.uploadState === 'queued' && i.file)
      .slice(0, availableSlots);

    for (const item of nextQueued) {
      startSingleUpload(item);
    }
  }, [queue, startSingleUpload]);

  // Poll lightweight status endpoint ONLY while at least one uploaded item is still processing
  const processingIds = React.useMemo(
    () =>
      queue
        .filter((item) => item.documentId && item.aiStatus === 'processing')
        .map((item) => item.documentId as string),
    [queue]
  );

  React.useEffect(() => {
    if (!open || processingIds.length === 0) {
      return;
    }

    let cancelled = false;

    async function pollStatuses() {
      try {
        const res = await fetch(
          `/api/documents/status?ids=${encodeURIComponent(processingIds.join(','))}`,
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;

        const data = (await res.json()) as { items?: StatusPollItem[] };
        if (!data.items || cancelled) return;

        const byId = new Map(data.items.map((row) => [row.id, row]));
        let anySettled = false;

        setQueue((prev) =>
          prev.map((item) => {
            if (!item.documentId) return item;
            const latest = byId.get(item.documentId);
            if (!latest) return item;

            if (
              item.aiStatus === 'processing' &&
              latest.processingStatus !== 'processing'
            ) {
              anySettled = true;
            }

            return {
              ...item,
              aiStatus: latest.processingStatus,
              candidateName: latest.candidateName,
              reviewReasons: latest.reviewReasons,
              error: latest.errorMessage,
            };
          })
        );

        if (anySettled) {
          onDocumentsChanged?.();
        }
      } catch {
        // Transient polling failure; next interval retries cleanly
      }
    }

    const interval = window.setInterval(() => {
      void pollStatuses();
    }, STATUS_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [open, processingIds, onDocumentsChanged]);

  function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;

    const incoming: UploadQueueItem[] = Array.from(files).map((file) => {
      const check = validateCvFileClient(file);
      const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      if (!check.ok) {
        return {
          localId,
          fileName: file.name,
          sizeBytes: file.size,
          fileType: getExtension(file.name),
          uploadState: 'rejected',
          uploadPct: 0,
          error: check.error,
        };
      }

      return {
        localId,
        file,
        fileName: check.sanitizedFileName,
        sizeBytes: file.size,
        fileType: check.fileType,
        uploadState: 'queued',
        uploadPct: 0,
      };
    });

    setQueue((prev) => [...incoming, ...prev]);
  }

  async function handleRetryAi(item: UploadQueueItem) {
    if (!item.documentId) return;

    updateItem(item.localId, (prev) => ({
      ...prev,
      aiStatus: 'processing',
      error: null,
    }));

    try {
      const res = await fetch(`/api/documents/${item.documentId}/retry`, {
        method: 'POST',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        updateItem(item.localId, (prev) => ({
          ...prev,
          aiStatus: 'failed',
          error: body.error ?? 'Retry request failed.',
        }));
      }
    } catch {
      updateItem(item.localId, (prev) => ({
        ...prev,
        aiStatus: 'failed',
        error: 'Network error while retrying.',
      }));
    }
  }

  function clearCompleted() {
    setQueue((prev) =>
      prev.filter(
        (item) =>
          item.uploadState === 'queued' ||
          item.uploadState === 'uploading' ||
          item.aiStatus === 'processing'
      )
    );
  }

  const hasClearable = queue.some(
    (item) =>
      item.uploadState === 'rejected' ||
      item.uploadState === 'upload_error' ||
      (item.uploadState === 'uploaded' && item.aiStatus !== 'processing')
  );

  const activeUploadCount = queue.filter(
    (i) => i.uploadState === 'queued' || i.uploadState === 'uploading'
  ).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload CVs</DialogTitle>
          <DialogDescription>
            Batch upload PDF, DOC, or DOCX files (up to 5 MB each). Uploads and AI
            classification run asynchronously in the background.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          <div
            role="button"
            tabIndex={0}
            aria-describedby="hr-dropzone-hint"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn(
              'careers-dropzone flex cursor-pointer flex-col items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[var(--b2)] bg-[var(--s2)] px-6 py-8 text-center outline-none',
              isDragging && 'is-drag'
            )}
          >
            <span className="careers-dz-icon grid h-12 w-12 place-items-center rounded-xl bg-[var(--brs)] text-[var(--br)]">
              <CloudUpload className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="mt-3 font-[family-name:var(--font-display)] text-[15px] font-semibold">
              Drag multiple CVs here or{' '}
              <span className="text-[var(--br)] underline underline-offset-4">
                browse files
              </span>
            </span>
            <span id="hr-dropzone-hint" className="mt-1 text-xs text-[var(--t3)]">
              PDF, DOC, or DOCX · Max 5 MB per file · Exempt from public rate limits
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {queue.length > 0 ? (
            <div className="flex flex-col gap-2.5" aria-live="polite">
              {queue.map((item) => {
                const badgeLabel =
                  item.uploadState === 'rejected'
                    ? 'Rejected'
                    : item.uploadState === 'upload_error'
                      ? 'Upload failed'
                      : item.uploadState === 'queued'
                        ? 'Queued'
                        : item.uploadState === 'uploading'
                          ? `Uploading ${item.uploadPct}%`
                          : item.aiStatus === 'completed'
                            ? 'Completed'
                            : item.aiStatus === 'needs_review'
                              ? 'Needs review'
                              : item.aiStatus === 'failed'
                                ? 'AI failed'
                                : 'AI processing…';

                return (
                  <div
                    key={item.localId}
                    className="flex flex-col gap-2 rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            'grid h-9 w-7 shrink-0 place-items-end justify-center rounded pb-1 font-mono text-[8px] font-bold uppercase text-white',
                            item.fileType === 'pdf'
                              ? 'bg-[#D52A33]'
                              : item.fileType === 'doc' || item.fileType === 'docx'
                                ? 'bg-[#2A5FD6]'
                                : 'bg-[var(--b2)]'
                          )}
                        >
                          {item.fileType ?? 'FILE'}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-[var(--t)]">
                            {item.candidateName
                              ? `${item.candidateName} (${item.fileName})`
                              : item.fileName}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t3)]">
                            <span>{formatBytes(item.sizeBytes)}</span>
                            <span>·</span>
                            <span>
                              Upload:{' '}
                              {item.uploadState === 'uploaded'
                                ? '100%'
                                : item.uploadState === 'uploading'
                                  ? `${item.uploadPct}%`
                                  : item.uploadState === 'queued'
                                    ? 'Waiting'
                                    : 'Blocked'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                            item.aiStatus === 'completed' &&
                              'bg-[var(--ok-bg)] text-[var(--ok)]',
                            item.aiStatus === 'needs_review' &&
                              'bg-[var(--warn-bg)] text-[var(--warn)]',
                            (item.uploadState === 'rejected' ||
                              item.uploadState === 'upload_error' ||
                              item.aiStatus === 'failed') &&
                              'bg-[var(--dg-bg)] text-[var(--dg)]',
                            (item.uploadState === 'queued' ||
                              item.uploadState === 'uploading' ||
                              item.aiStatus === 'processing') &&
                              'bg-[var(--s3)] text-[var(--t2)]'
                          )}
                        >
                          {item.uploadState === 'uploading' ||
                          item.aiStatus === 'processing' ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          ) : item.aiStatus === 'completed' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : item.aiStatus === 'needs_review' ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : item.uploadState === 'rejected' ||
                            item.uploadState === 'upload_error' ||
                            item.aiStatus === 'failed' ? (
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                          ) : null}
                          {badgeLabel}
                        </span>

                        {item.uploadState === 'upload_error' && item.file ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => startSingleUpload(item)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Retry
                          </Button>
                        ) : null}

                        {item.aiStatus === 'failed' && item.documentId ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleRetryAi(item)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Retry
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {item.uploadState === 'uploading' ? (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--s3)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#D9124F] to-[#FF4D89] transition-[width] duration-150"
                          style={{ width: `${item.uploadPct}%` }}
                        />
                      </div>
                    ) : null}

                    {item.error ? (
                      <p className="m-0 text-xs text-[var(--dg)]">{item.error}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <div className="flex items-center gap-2 text-xs text-[var(--t3)]">
            {activeUploadCount > 0
              ? `Uploading ${activeUploadCount} file(s)…`
              : processingIds.length > 0
                ? `AI classifying ${processingIds.length} CV(s) in background…`
                : 'Ready'}
          </div>
          <div className="flex items-center gap-2">
            {hasClearable ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearCompleted}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear finished
              </Button>
            ) : null}
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
