'use client';

import * as React from 'react';
import { AlertCircle, CloudUpload, Lock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { validateCvFileClient, type SupportedFileType } from '@/lib/file-validation';
import { cn } from '@/lib/utils';

type UploadStage = 'select' | 'uploading' | 'done';

const ACCEPT_ATTR =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function CareersUploadCard() {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const xhrRef = React.useRef<XMLHttpRequest | null>(null);

  const [stage, setStage] = React.useState<UploadStage>('select');
  const [isDragging, setIsDragging] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<{
    name: string;
    size: number;
    fileType: SupportedFileType;
  } | null>(null);
  const [uploadPct, setUploadPct] = React.useState(0);

  React.useEffect(() => {
    return () => {
      xhrRef.current?.abort();
    };
  }, []);

  function startUpload(file: File) {
    const check = validateCvFileClient(file);
    if (!check.ok) {
      setErrorMessage(check.error);
      return;
    }

    setErrorMessage(null);
    setSelectedFile({
      name: check.sanitizedFileName,
      size: file.size,
      fileType: check.fileType,
    });
    setUploadPct(0);
    setStage('uploading');

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        setUploadPct(pct);
      }
    });

    xhr.addEventListener('load', () => {
      xhrRef.current = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadPct(100);
        setStage('done');
        return;
      }

      let serverError = 'Unable to upload your CV right now. Please try again.';
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string };
        if (parsed.error) {
          serverError = parsed.error;
        }
      } catch {
        // Keep generic message
      }

      setStage('select');
      setErrorMessage(serverError);
    });

    xhr.addEventListener('error', () => {
      xhrRef.current = null;
      setStage('select');
      setErrorMessage('Network error while uploading. Please check your connection and try again.');
    });

    xhr.addEventListener('abort', () => {
      xhrRef.current = null;
    });

    xhr.open('POST', '/api/public/upload');
    xhr.send(formData);
  }

  function handleFileList(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (files.length > 1) {
      setErrorMessage('Please upload one CV file at a time.');
      return;
    }
    const file = files[0];
    if (file) {
      startUpload(file);
    }
  }

  function handleReset() {
    xhrRef.current?.abort();
    setStage('select');
    setErrorMessage(null);
    setSelectedFile(null);
    setUploadPct(0);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  const stepLabel =
    stage === 'select' ? 'STEP 1 / 2' : stage === 'uploading' ? 'STEP 2 / 2' : 'DONE';

  return (
    <section
      aria-labelledby="careers-upload-title"
      className="careers-upload-shell rounded-[26px] border border-[var(--b)] bg-[var(--s2)] p-2.5 shadow-[0_28px_64px_rgba(0,0,0,0.18)]"
    >
      <div className="flex min-h-[430px] flex-col rounded-[18px] bg-[var(--s)] p-6 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2
            id="careers-upload-title"
            className="m-0 font-[family-name:var(--font-display)] text-[17px] font-semibold"
          >
            Submit your CV
          </h2>
          <span className="font-mono text-xs text-[var(--t3)]">{stepLabel}</span>
        </div>

        {stage === 'select' ? (
          <div className="flex flex-1 flex-col">
            <div
              role="button"
              tabIndex={0}
              aria-describedby="careers-dropzone-hint"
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
                handleFileList(e.dataTransfer.files);
              }}
              className={cn(
                'careers-dropzone flex flex-1 cursor-pointer flex-col items-center justify-center rounded-[22px] border-[1.5px] border-dashed border-[var(--b2)] bg-[var(--s)] px-6 py-12 text-center outline-none',
                isDragging && 'is-drag'
              )}
            >
              <span className="careers-dz-icon grid h-16 w-16 place-items-center rounded-[18px] bg-[var(--brs)] text-[var(--br)]">
                <CloudUpload className="h-7 w-7" aria-hidden="true" />
              </span>
              <span className="mt-4 font-[family-name:var(--font-display)] text-[17px] font-semibold">
                Drag your CV here or{' '}
                <span className="text-[var(--br)] underline decoration-[1.5px] underline-offset-4">
                  browse
                </span>
              </span>
              <span id="careers-dropzone-hint" className="mt-1.5 text-[13px] text-[var(--t3)]">
                One file, up to 5 MB
              </span>
              <div className="mt-4 flex flex-wrap justify-center gap-2 font-mono text-[11px] font-semibold">
                <span className="rounded-md bg-[rgba(224,53,60,0.12)] px-2 py-0.5 text-[#E0353C] dark:text-[#FF6B70]">
                  PDF
                </span>
                <span className="rounded-md bg-[rgba(47,107,235,0.12)] px-2 py-0.5 text-[#4F86F7]">
                  DOC
                </span>
                <span className="rounded-md bg-[rgba(47,107,235,0.12)] px-2 py-0.5 text-[#4F86F7]">
                  DOCX
                </span>
              </div>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT_ATTR}
              multiple={false}
              className="sr-only"
              onChange={(e) => {
                handleFileList(e.target.files);
                e.target.value = '';
              }}
            />

            {errorMessage ? (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2.5 rounded-lg bg-[var(--dg-bg)] px-3 py-2.5 text-[13px] font-medium text-[var(--dg)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <p className="mt-3.5 mb-0 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--t3)]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Your file is sent over an encrypted connection.
            </p>
          </div>
        ) : null}

        {stage === 'uploading' && selectedFile ? (
          <div
            aria-live="polite"
            className="flex flex-1 flex-col justify-center gap-5"
          >
            <div className="flex items-center gap-3.5 rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5">
              <span
                className={cn(
                  'grid h-11 w-9 shrink-0 place-items-end justify-center rounded-[5px] pb-1.5 font-mono text-[9px] font-bold uppercase text-white',
                  selectedFile.fileType === 'pdf'
                    ? 'bg-gradient-to-br from-[#F2525A] to-[#D52A33]'
                    : 'bg-gradient-to-br from-[#4F86F7] to-[#2A5FD6]'
                )}
              >
                {selectedFile.fileType}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{selectedFile.name}</div>
                <div className="mt-0.5 flex items-center justify-between text-xs text-[var(--t3)]">
                  <span>{formatBytes(selectedFile.size)}</span>
                  <span className="font-mono">{uploadPct}%</span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--s3)]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D9124F] to-[#FF4D89] transition-[width] duration-150 ease-linear"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="m-0 text-center text-sm text-[var(--t2)]">
              Uploading your CV securely…
            </p>
          </div>
        ) : null}

        {stage === 'done' ? (
          <div
            aria-live="polite"
            className="flex flex-1 flex-col items-center justify-center px-2 py-4 text-center"
          >
            <div className="relative mb-5 h-24 w-24" aria-hidden="true">
              <svg
                className="careers-done-ring h-24 w-24 -rotate-90"
                viewBox="0 0 100 100"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  strokeWidth="4"
                  className="stroke-[var(--ok-bg)]"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  strokeWidth="4"
                  strokeLinecap="round"
                  className="careers-arc stroke-[var(--ok)]"
                />
              </svg>
              <div className="careers-done-tick absolute inset-0 grid place-items-center text-[var(--ok)]">
                <svg
                  className="h-10 w-10"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12.5 10 17.5 19.5 7" />
                </svg>
              </div>
              <span
                className="careers-particle"
                style={{ '--x': '-54px', '--y': '-38px' } as React.CSSProperties}
              />
              <span
                className="careers-particle"
                style={
                  { '--x': '56px', '--y': '-42px', background: '#FF7AA8' } as React.CSSProperties
                }
              />
              <span
                className="careers-particle"
                style={
                  { '--x': '-60px', '--y': '28px', background: '#FF7AA8' } as React.CSSProperties
                }
              />
              <span
                className="careers-particle"
                style={{ '--x': '58px', '--y': '34px' } as React.CSSProperties}
              />
            </div>

            <h3 className="m-0 font-[family-name:var(--font-display)] text-2xl font-semibold">
              Done
            </h3>
            <p className="mt-2 max-w-[340px] text-sm leading-relaxed text-[var(--t2)]">
              Your CV has been received. Our HR team will review it and get in touch if
              there&apos;s a match.
            </p>

            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              className="mt-6"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Upload another CV
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
