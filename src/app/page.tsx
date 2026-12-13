import Image from 'next/image';
import Link from 'next/link';
import { LayoutGrid, Lock } from 'lucide-react';
import { CareersUploadCard } from '@/components/careers/careers-upload-card';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserAccountMenu } from '@/components/user-account-menu';
import { getOptionalHrUser } from '@/lib/auth';

export default async function CareersPage() {
  const hrUser = await getOptionalHrUser();
  return (
    <div className="relative flex min-h-screen flex-col bg-[var(--bg)] text-[var(--t)]">
      <div className="careers-grid-bg" aria-hidden="true" />
      <div
        className="careers-glow -top-[120px] -right-[80px] h-[520px] w-[520px]"
        aria-hidden="true"
      />
      <div
        className="careers-glow -bottom-[160px] -left-[120px] h-[420px] w-[420px]"
        style={{ animationDelay: '-9s' }}
        aria-hidden="true"
      />

      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[var(--b)] bg-[var(--s)]/80 px-6 py-4 backdrop-blur-md lg:px-12">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/brand/logo-dark.png"
            alt="5D VR"
            width={34}
            height={34}
            priority
            className="brand-mark-dark h-[34px] w-[34px] object-contain"
          />
          <Image
            src="/brand/logo-light.png"
            alt="5D VR"
            width={34}
            height={34}
            priority
            className="brand-mark-light h-[34px] w-[34px] object-contain"
          />
          <span className="h-[26px] w-px bg-[var(--b2)]" aria-hidden="true" />
          <span className="flex flex-col leading-tight">
            <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold">
              Careers
            </strong>
            <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--t3)]">
              FUTURE REALITY
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {hrUser ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--b)] bg-[var(--s)] px-3.5 text-[13px] font-semibold text-[var(--t)] transition-colors hover:border-[var(--b2)] hover:bg-[var(--s2)]"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CV Library</span>
              </Link>
              <UserAccountMenu user={hrUser} showDashboardLink />
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--b)] bg-[var(--s)] px-3.5 text-[13px] font-semibold text-[var(--t)] transition-colors hover:border-[var(--b2)] hover:bg-[var(--s2)]"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>HR login</span>
            </Link>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 items-center gap-12 px-6 py-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-12 lg:py-16">
        <section className="flex flex-col items-start gap-5">
          <span className="inline-flex h-[30px] items-center gap-2 rounded-full border border-[var(--b)] bg-[var(--s)] pl-1.5 pr-3 text-[12.5px] font-semibold text-[var(--t2)]">
            <span className="careers-eyebrow-pulse" aria-hidden="true" />
            We&apos;re hiring across all teams
          </span>

          <h1 className="m-0 font-[family-name:var(--font-display)] text-[clamp(36px,5vw,60px)] font-semibold leading-[1.03] tracking-[-0.035em]">
            Your next chapter starts with{' '}
            <span className="careers-title-accent">one upload.</span>
          </h1>

          <p className="m-0 max-w-[500px] text-[16.5px] leading-[1.6] text-[var(--t2)]">
            Drop your CV and we&apos;ll take it from there. Our system reads your
            experience and skills, so it reaches the right people on our HR team.
          </p>

          <ul className="m-0 mt-2 flex list-none flex-col gap-3 p-0 text-[14.5px] text-[var(--t2)]">
            <li>
              <strong className="font-semibold text-[var(--t)]">Under a minute.</strong> No
              forms, just your CV.
            </li>
            <li>
              <strong className="font-semibold text-[var(--t)]">PDF, DOC or DOCX</strong> up
              to 5 MB.
            </li>
            <li>
              <strong className="font-semibold text-[var(--t)]">Private by default.</strong>{' '}
              Only our HR team can see it.
            </li>
          </ul>
        </section>

        <CareersUploadCard />
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--b)] px-6 py-5 text-[12.5px] text-[var(--t3)] lg:px-12">
        <span>© 2026 5D VR · Future Reality</span>
        <span>Private candidate intake portal</span>
      </footer>
    </div>
  );
}
