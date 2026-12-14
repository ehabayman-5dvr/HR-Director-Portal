'use client';

import * as React from 'react';
import { AlertCircle, Loader2, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

export interface DeleteCvTarget {
  id: string;
  displayName: string;
  fileName: string;
}

interface DeleteConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: DeleteCvTarget | null;
  onDeleted: (deletedId: string) => void;
}

export function DeleteConfirmModal({
  open,
  onOpenChange,
  target,
  onDeleted,
}: DeleteConfirmModalProps) {
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setError(null);
    }
  }, [open, target?.id]);

  const handleConfirm = async () => {
    if (!target || isDeleting) return;

    setIsDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/documents/${target.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => null)) as
        | { deleted?: boolean; error?: string }
        | null;

      if (!res.ok) {
        throw new Error(data?.error ?? 'Failed to permanently delete this CV.');
      }

      onOpenChange(false);
      onDeleted(target.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to permanently delete this CV.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isDeleting && !nextOpen) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        hideCloseButton
        className="max-w-[440px] gap-3.5 p-6"
      >
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--dg-bg)] text-[var(--dg)]">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </div>

        <DialogTitle className="text-xl font-bold">
          Delete this CV permanently?
        </DialogTitle>

        <DialogDescription className="leading-relaxed">
          <strong className="font-semibold text-[var(--t)]">
            {target?.displayName ?? 'This candidate'}
          </strong>
          {target && target.displayName !== target.fileName
            ? ` (${target.fileName})`
            : ''}{' '}
          will be permanently removed, including the original CV file in private storage and all extracted metadata. This action cannot be undone.
        </DialogDescription>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--dg)]/40 bg-[var(--dg-bg)] px-3.5 py-2.5 text-xs text-[var(--dg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="mt-1.5 flex justify-end gap-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
            className="h-10 cursor-pointer rounded-[10px] border border-[var(--b)] bg-[var(--s)] px-4 text-sm font-semibold text-[var(--t)] transition hover:bg-[var(--s2)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleConfirm()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-[#C62A31] px-4 text-sm font-semibold text-white transition hover:bg-[#AE2229] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Deleting...
              </>
            ) : (
              'Delete permanently'
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
