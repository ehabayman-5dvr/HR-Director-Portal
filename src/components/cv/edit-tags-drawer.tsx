'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertCircle, Loader2, Plus, RotateCw, X } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentPatchSchema } from '@/lib/document-mutations';
import type { CvDetailDocument } from '@/lib/document-types';
import { SENIORITY_LEVELS } from '@/lib/search-types';

interface EditTagsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string | null;
  initialDocument?: CvDetailDocument | null;
  onOptimisticSave?: (updated: CvDetailDocument) => void;
  onSaved?: (updated: CvDetailDocument) => void;
  onRollback?: (previous: CvDetailDocument) => void;
}

interface EditFormState {
  candidateName: string;
  currentTitle: string;
  jobCategories: string[];
  seniorityLevel: string;
  experienceYears: string;
  skills: string[];
  languages: string[];
  candidateEmail: string;
  candidatePhone: string;
  location: string;
  education: string;
  summary: string;
  needsReview: boolean;
}

function toFormState(doc: CvDetailDocument): EditFormState {
  return {
    candidateName: doc.candidateName ?? '',
    currentTitle: doc.currentTitle ?? '',
    jobCategories: [...doc.jobCategories],
    seniorityLevel: doc.seniorityLevel ?? '',
    experienceYears:
      doc.experienceYears !== null && doc.experienceYears !== undefined
        ? String(doc.experienceYears)
        : '',
    skills: [...doc.skills],
    languages: [...doc.languages],
    candidateEmail: doc.candidateEmail ?? '',
    candidatePhone: doc.candidatePhone ?? '',
    location: doc.location ?? '',
    education: doc.education ?? '',
    summary: doc.summary ?? '',
    needsReview: doc.needsReview,
  };
}

interface ChipInputProps {
  id: string;
  label: string;
  values: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
  error?: string;
}

function ChipInput({
  id,
  label,
  values,
  placeholder,
  onChange,
  error,
}: ChipInputProps) {
  const [draft, setDraft] = React.useState('');

  const addValues = React.useCallback(
    (rawInput: string) => {
      const candidates = rawInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (candidates.length === 0) return;

      const seen = new Set(values.map((v) => v.toLowerCase()));
      const next = [...values];
      for (const item of candidates) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          next.push(item);
        }
      }
      onChange(next);
      setDraft('');
    },
    [onChange, values]
  );

  const removeValue = (target: string) => {
    onChange(values.filter((v) => v !== target));
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
      >
        {label}
      </label>

      {values.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pb-1">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--b)] bg-[var(--s2)] py-0.5 pl-2.5 pr-1 text-xs font-medium text-[var(--t)]"
            >
              <span>{item}</span>
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => removeValue(item)}
                className="grid h-4 w-4 cursor-pointer place-items-center rounded text-[var(--t3)] transition hover:bg-[var(--s3)] hover:text-[var(--dg)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addValues(draft);
            } else if (e.key === 'Backspace' && draft === '' && values.length > 0) {
              onChange(values.slice(0, -1));
            }
          }}
          className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] placeholder:text-[var(--t3)] focus:border-[var(--br)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => addValues(draft)}
          disabled={!draft.trim()}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-xs font-semibold text-[var(--t)] transition hover:border-[var(--b2)] hover:bg-[var(--s3)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </div>
      {error ? <p className="text-xs text-[var(--dg)]">{error}</p> : null}
    </div>
  );
}

export function EditTagsDrawer({
  open,
  onOpenChange,
  documentId,
  initialDocument,
  onOptimisticSave,
  onSaved,
  onRollback,
}: EditTagsDrawerProps) {
  const [sourceDoc, setSourceDoc] = React.useState<CvDetailDocument | null>(null);
  const [form, setForm] = React.useState<EditFormState | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!open || !documentId) {
      return;
    }

    setSaveError(null);
    setFieldErrors({});
    setLoadError(null);

    if (initialDocument && initialDocument.id === documentId) {
      setSourceDoc(initialDocument);
      setForm(toFormState(initialDocument));
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setSourceDoc(null);
    setForm(null);

    fetch(`/api/documents/${documentId}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as
          | { document?: CvDetailDocument; error?: string }
          | null;
        if (!res.ok || !data?.document) {
          throw new Error(data?.error ?? 'Unable to load CV details.');
        }
        return data.document;
      })
      .then((doc) => {
        setSourceDoc(doc);
        setForm(toFormState(doc));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load CV details.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [open, documentId, initialDocument, reloadTick]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!documentId || !sourceDoc || !form || isSaving) return;

    setSaveError(null);
    setFieldErrors({});

    const expTrimmed = form.experienceYears.trim();
    let parsedExp: number | null = null;
    if (expTrimmed.length > 0) {
      const num = Number(expTrimmed);
      if (!Number.isInteger(num) || num < 0 || num > 80) {
        setFieldErrors({
          experienceYears: 'Experience years must be a whole number between 0 and 80.',
        });
        return;
      }
      parsedExp = num;
    }

    const stringChanged = (nextVal: string | null, prevVal: string | null) =>
      nextVal !== (prevVal?.trim() || null);
    const arrayChanged = (nextArr: readonly string[], prevArr: readonly string[]) =>
      nextArr.length !== prevArr.length ||
      nextArr.some(
        (val, i) => val.trim().toLowerCase() !== (prevArr[i] ?? '').trim().toLowerCase()
      );

    const candidateName = form.candidateName.trim() || null;
    const currentTitle = form.currentTitle.trim() || null;
    const seniorityLevel = form.seniorityLevel === '' ? null : form.seniorityLevel;
    const candidateEmail = form.candidateEmail.trim() || null;
    const candidatePhone = form.candidatePhone.trim() || null;
    const location = form.location.trim() || null;
    const education = form.education.trim() || null;
    const summary = form.summary.trim() || null;

    const rawPayload: Record<string, unknown> = {};
    if (stringChanged(candidateName, sourceDoc.candidateName)) {
      rawPayload.candidateName = candidateName;
    }
    if (stringChanged(currentTitle, sourceDoc.currentTitle)) {
      rawPayload.currentTitle = currentTitle;
    }
    if (arrayChanged(form.jobCategories, sourceDoc.jobCategories)) {
      rawPayload.jobCategories = form.jobCategories;
    }
    if (seniorityLevel !== (sourceDoc.seniorityLevel ?? null)) {
      rawPayload.seniorityLevel = seniorityLevel;
    }
    if (parsedExp !== (sourceDoc.experienceYears ?? null)) {
      rawPayload.experienceYears = parsedExp;
    }
    if (arrayChanged(form.skills, sourceDoc.skills)) {
      rawPayload.skills = form.skills;
    }
    if (arrayChanged(form.languages, sourceDoc.languages)) {
      rawPayload.languages = form.languages;
    }
    if (stringChanged(candidateEmail, sourceDoc.candidateEmail)) {
      rawPayload.candidateEmail = candidateEmail;
    }
    if (stringChanged(candidatePhone, sourceDoc.candidatePhone)) {
      rawPayload.candidatePhone = candidatePhone;
    }
    if (stringChanged(location, sourceDoc.location)) {
      rawPayload.location = location;
    }
    if (stringChanged(education, sourceDoc.education)) {
      rawPayload.education = education;
    }
    if (stringChanged(summary, sourceDoc.summary)) {
      rawPayload.summary = summary;
    }
    if (form.needsReview !== sourceDoc.needsReview) {
      rawPayload.needsReview = form.needsReview;
    }

    if (Object.keys(rawPayload).length === 0) {
      onOpenChange(false);
      return;
    }

    const validated = DocumentPatchSchema.safeParse(rawPayload);
    if (!validated.success) {
      const flat = validated.error.flatten().fieldErrors;
      const nextErrors: Record<string, string> = {};
      for (const [key, messages] of Object.entries(flat)) {
        if (messages && messages[0]) {
          nextErrors[key] = messages[0];
        }
      }
      setFieldErrors(nextErrors);
      setSaveError('Please correct the highlighted fields.');
      return;
    }

    const patch = validated.data;
    const nextStatus =
      patch.needsReview === false && sourceDoc.processingStatus === 'needs_review'
        ? 'completed'
        : patch.needsReview === true && sourceDoc.processingStatus === 'completed'
          ? 'needs_review'
          : sourceDoc.processingStatus;

    const optimisticDoc: CvDetailDocument = {
      ...sourceDoc,
      candidateName:
        patch.candidateName !== undefined ? patch.candidateName : sourceDoc.candidateName,
      currentTitle:
        patch.currentTitle !== undefined ? patch.currentTitle : sourceDoc.currentTitle,
      jobCategories:
        patch.jobCategories !== undefined ? patch.jobCategories : sourceDoc.jobCategories,
      seniorityLevel:
        patch.seniorityLevel !== undefined
          ? patch.seniorityLevel
          : sourceDoc.seniorityLevel,
      experienceYears:
        patch.experienceYears !== undefined
          ? patch.experienceYears
          : sourceDoc.experienceYears,
      skills: patch.skills !== undefined ? patch.skills : sourceDoc.skills,
      languages: patch.languages !== undefined ? patch.languages : sourceDoc.languages,
      candidateEmail:
        patch.candidateEmail !== undefined
          ? patch.candidateEmail
          : sourceDoc.candidateEmail,
      candidatePhone:
        patch.candidatePhone !== undefined
          ? patch.candidatePhone
          : sourceDoc.candidatePhone,
      location: patch.location !== undefined ? patch.location : sourceDoc.location,
      education: patch.education !== undefined ? patch.education : sourceDoc.education,
      summary: patch.summary !== undefined ? patch.summary : sourceDoc.summary,
      needsReview:
        patch.needsReview !== undefined ? patch.needsReview : sourceDoc.needsReview,
      processingStatus: nextStatus,
      reviewReasons:
        nextStatus === 'completed' ? [] : sourceDoc.reviewReasons,
      editedFields: Array.from(
        new Set([...sourceDoc.editedFields, ...Object.keys(patch)])
      ),
      updatedAt: new Date().toISOString(),
    };

    setIsSaving(true);
    onOptimisticSave?.(optimisticDoc);

    try {
      const res = await fetch(`/api/documents/${documentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });

      const data = (await res.json().catch(() => null)) as
        | { document?: CvDetailDocument; error?: string; fieldErrors?: Record<string, string[]> }
        | null;

      if (!res.ok || !data?.document) {
        if (data?.fieldErrors) {
          const nextErrors: Record<string, string> = {};
          for (const [key, messages] of Object.entries(data.fieldErrors)) {
            if (messages?.[0]) nextErrors[key] = messages[0];
          }
          setFieldErrors(nextErrors);
        }
        throw new Error(data?.error ?? 'Failed to save changes.');
      }

      onSaved?.(data.document);
      onOpenChange(false);
    } catch (err) {
      onRollback?.(sourceDoc);
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save changes. Please retry.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <DialogPrimitive.Content
          onEscapeKeyDown={(e) => {
            if (isSaving) e.preventDefault();
          }}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[540px] flex-col border-l border-[var(--b)] bg-[var(--s)] text-[var(--t)] shadow-[-20px_0_60px_rgba(0,0,0,0.45)] outline-none"
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[var(--b)] px-6 py-5">
            <div className="min-w-0">
              <DialogPrimitive.Title className="m-0 font-[family-name:var(--font-display)] text-lg font-bold tracking-[-0.02em]">
                Edit Classification &amp; Details
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 truncate text-xs text-[var(--t2)]">
                {sourceDoc?.fileName ?? 'Update candidate metadata and semantic tags.'}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close editor"
              disabled={isSaving}
              className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-lg text-[var(--t3)] transition hover:bg-[var(--s3)] hover:text-[var(--t)] disabled:opacity-40"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Drawer Body */}
          {isLoading ? (
            <div aria-busy="true" className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
              <Skeleton className="h-20 w-full" />
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : loadError ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <AlertCircle className="h-8 w-8 text-[var(--dg)]" aria-hidden="true" />
              <p className="mt-3 text-sm text-[var(--t2)]">{loadError}</p>
              <button
                type="button"
                onClick={() => setReloadTick((t) => t + 1)}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--btn)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--btn-hover)]"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : form && sourceDoc ? (
            <form
              key={sourceDoc.id}
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {saveError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--dg)]/40 bg-[var(--dg-bg)] px-3.5 py-2.5 text-xs text-[var(--dg)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
                    <span>{saveError}</span>
                  </div>
                ) : null}

                {/* Needs Review Toggle */}
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
                  <input
                    type="checkbox"
                    checked={form.needsReview}
                    onChange={(e) =>
                      setForm((prev) =>
                        prev ? { ...prev, needsReview: e.target.checked } : prev
                      )
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--btn)]"
                  />
                  <div>
                    <div className="text-sm font-semibold text-[var(--t)]">
                      Needs HR Review
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--t2)]">
                      Uncheck once verified to mark this CV as completed and clear pending review alerts.
                    </p>
                  </div>
                </label>

                {/* Identity */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-candidate-name"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Candidate Name
                    </label>
                    <input
                      id="edit-candidate-name"
                      type="text"
                      value={form.candidateName}
                      placeholder="Full name"
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, candidateName: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                    {fieldErrors.candidateName ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.candidateName}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-current-title"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Current Title
                    </label>
                    <input
                      id="edit-current-title"
                      type="text"
                      value={form.currentTitle}
                      placeholder="e.g. Senior Unity Developer"
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, currentTitle: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                    {fieldErrors.currentTitle ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.currentTitle}</p>
                    ) : null}
                  </div>
                </div>

                {/* Specialization */}
                <ChipInput
                  id="edit-job-categories"
                  label="Specialization / Job Categories"
                  values={form.jobCategories}
                  placeholder="Type category and press Enter"
                  onChange={(jobCategories) =>
                    setForm((p) => (p ? { ...p, jobCategories } : p))
                  }
                  error={fieldErrors.jobCategories}
                />

                {/* Seniority & Experience */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-seniority"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Seniority Level
                    </label>
                    <select
                      id="edit-seniority"
                      value={form.seniorityLevel}
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, seniorityLevel: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    >
                      <option value="">None / Not detected</option>
                      {SENIORITY_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.seniorityLevel ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.seniorityLevel}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-experience-years"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Experience (Years)
                    </label>
                    <input
                      id="edit-experience-years"
                      type="number"
                      min={0}
                      max={80}
                      step={1}
                      value={form.experienceYears}
                      placeholder="Leave empty if unknown"
                      onChange={(e) =>
                        setForm((p) =>
                          p ? { ...p, experienceYears: e.target.value } : p
                        )
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                    {fieldErrors.experienceYears ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.experienceYears}</p>
                    ) : null}
                  </div>
                </div>

                {/* Skills & Languages */}
                <ChipInput
                  id="edit-skills"
                  label="Skills"
                  values={form.skills}
                  placeholder="Type skill (e.g. Unity 3D, React) and press Enter"
                  onChange={(skills) => setForm((p) => (p ? { ...p, skills } : p))}
                  error={fieldErrors.skills}
                />

                <ChipInput
                  id="edit-languages"
                  label="Languages"
                  values={form.languages}
                  placeholder="Type language (e.g. Arabic, English) and press Enter"
                  onChange={(languages) => setForm((p) => (p ? { ...p, languages } : p))}
                  error={fieldErrors.languages}
                />

                {/* Contact & Location */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-email"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Email
                    </label>
                    <input
                      id="edit-email"
                      type="email"
                      value={form.candidateEmail}
                      placeholder="candidate@example.com"
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, candidateEmail: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                    {fieldErrors.candidateEmail ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.candidateEmail}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-phone"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Phone
                    </label>
                    <input
                      id="edit-phone"
                      type="text"
                      value={form.candidatePhone}
                      placeholder="+20 10 ..."
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, candidatePhone: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                    {fieldErrors.candidatePhone ? (
                      <p className="text-xs text-[var(--dg)]">{fieldErrors.candidatePhone}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-location"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Location
                    </label>
                    <input
                      id="edit-location"
                      type="text"
                      value={form.location}
                      placeholder="Cairo, Egypt"
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, location: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-education"
                      className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                    >
                      Education
                    </label>
                    <input
                      id="edit-education"
                      type="text"
                      value={form.education}
                      placeholder="Degree & institution"
                      onChange={(e) =>
                        setForm((p) => (p ? { ...p, education: e.target.value } : p))
                      }
                      className="h-9 w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] px-3 text-sm text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Summary */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-summary"
                    className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--t3)]"
                  >
                    AI / HR Summary
                  </label>
                  <textarea
                    id="edit-summary"
                    rows={4}
                    value={form.summary}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, summary: e.target.value } : p))
                    }
                    className="w-full rounded-lg border border-[var(--b)] bg-[var(--s2)] p-3 text-sm leading-relaxed text-[var(--t)] focus:border-[var(--br)] focus:outline-none"
                  />
                  {fieldErrors.summary ? (
                    <p className="text-xs text-[var(--dg)]">{fieldErrors.summary}</p>
                  ) : null}
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="flex items-center justify-end gap-2.5 border-t border-[var(--b)] bg-[var(--s2)] px-6 py-4">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  disabled={isSaving}
                  className="h-10 cursor-pointer rounded-[10px] border border-[var(--b)] bg-[var(--s)] px-4 text-sm font-semibold text-[var(--t)] transition hover:bg-[var(--s3)] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-[var(--btn)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--btn-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    'Save changes'
                  )}
                </button>
              </div>
            </form>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
