import Link from 'next/link';
import { ArrowLeft, FileSearch } from 'lucide-react';

export default function CvNotFoundPage() {
  return (
    <main className="flex min-h-[calc(100vh-64px)] items-center justify-center px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[var(--b)] bg-[var(--s)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[var(--brs)] text-[var(--br)]">
          <FileSearch className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--t)]">
          CV not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--t2)]">
          This candidate CV may have been permanently deleted or the link is invalid.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[var(--btn)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--btn-hover)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to library
        </Link>
      </div>
    </main>
  );
}
