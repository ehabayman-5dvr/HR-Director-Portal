import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        5D Talent — Careers Portal
      </h1>
      <p className="text-sm text-[var(--t2)]">
        Public CV intake will be wired in Slice 002.
      </p>
      <Link
        href="/login"
        className="rounded-lg border border-[var(--b)] bg-[var(--s)] px-4 py-2 text-sm font-semibold text-[var(--t)] hover:border-[var(--br)]"
      >
        HR Login
      </Link>
    </main>
  );
}
