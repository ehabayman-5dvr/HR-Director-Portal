import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, ChevronLeft, ShieldAlert } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-signin-button';
import { ThemeToggle } from '@/components/theme-toggle';

const SORTED_PREVIEW = [
  {
    ini: 'OK',
    name: 'Omar Khaled',
    meta: 'Software Engineering · Mid',
    yrs: '5y',
    av: '#5B5BD6',
  },
  {
    ini: 'NH',
    name: 'Nour Hassan',
    meta: 'Marketing · Junior',
    yrs: '2y',
    av: '#C2772B',
  },
  {
    ini: 'YA',
    name: 'Youssef Adel',
    meta: 'Finance · Lead',
    yrs: '12y',
    av: '#1E9E8A',
  },
] as const;

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-screen w-full flex-wrap bg-[var(--bg)] text-[var(--t)]">
      {/* Left showcase panel matching 2 · HR login-html/Login.dc.html */}
      <aside
        aria-label="5D Talent preview"
        className="flex min-w-0 flex-[1_1_520px] flex-col justify-between gap-10 px-8 py-10 text-[#F4F4F6] lg:px-14"
        style={{
          background:
            'radial-gradient(420px 380px at 55% 40%, rgba(255,47,117,0.28), transparent 70%), radial-gradient(300px 260px at 100% 100%, rgba(120,60,255,0.16), transparent 70%), #09090B',
        }}
      >
        <div className="flex items-center gap-3.5">
          <Image
            src="/brand/logo-dark.png"
            alt="5D VR"
            width={40}
            height={40}
            priority
            className="h-10 w-10 object-contain"
          />
          <div className="flex flex-col leading-tight">
            <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold">
              5D Talent
            </strong>
            <span className="text-[11px] tracking-[0.08em] text-white/55">
              HR WORKSPACE
            </span>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[520px] flex-col gap-3.5">
          <span className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-white/55">
            <span className="h-[7px] w-[7px] rounded-full bg-[#2FD08F]" />
            READING INCOMING CVS
          </span>

          <div className="flex gap-4 rounded-[18px] border border-white/10 bg-white/[0.05] p-4">
            <div className="relative flex h-[150px] w-[104px] shrink-0 flex-col gap-1.5 overflow-hidden rounded-[10px] bg-[#F4F4F6] px-2.5 py-3">
              <span className="h-1.5 w-[70%] rounded bg-[#161616]" />
              <span className="h-1 w-[92%] rounded bg-[#DCDCE3]" />
              <span className="h-1 w-[80%] rounded bg-[#DCDCE3]" />
              <span className="h-1 w-[88%] rounded bg-[#DCDCE3]" />
              <span className="h-1 w-[60%] rounded bg-[#DCDCE3]" />
              <span className="h-1 w-[90%] rounded bg-[#DCDCE3]" />
              <span
                className="pointer-events-none absolute inset-x-0 top-[70px] h-7 border-b-[1.5px] border-[#FF2F75]"
                style={{
                  background:
                    'linear-gradient(180deg, transparent, rgba(255,47,117,0.25))',
                }}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5">
              <span className="truncate font-mono text-xs text-white/60">
                Sara_Ahmed_CV.pdf
              </span>
              <span className="font-[family-name:var(--font-display)] text-[22px] font-semibold leading-tight">
                Sara Ahmed
              </span>
              <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                <span className="rounded-full border border-[#FF2F75]/45 bg-[#FF2F75]/20 px-2.5 py-1 text-[#FF9CBE]">
                  UI/UX Design
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.08] px-2.5 py-1">
                  Senior
                </span>
                <span className="rounded-full border border-white/12 bg-white/[0.08] px-2.5 py-1">
                  9 yrs exp
                </span>
              </div>
            </div>
          </div>

          <span className="mt-2 font-mono text-[11px] tracking-[0.12em] text-white/55">
            SORTED
          </span>

          <div className="flex flex-col gap-2.5">
            {SORTED_PREVIEW.map((row) => (
              <div
                key={row.name}
                className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.04] px-3.5 py-2.5 text-[13px]"
              >
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: row.av }}
                >
                  {row.ini}
                </span>
                <span className="flex-1 truncate font-semibold">{row.name}</span>
                <span className="hidden text-xs text-white/60 sm:inline">
                  {row.meta}
                </span>
                <span className="font-mono text-xs text-[#FF9CBE]">
                  {row.yrs}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-[family-name:var(--font-display)] text-[32px] font-semibold leading-[1.12] tracking-[-0.03em] lg:text-[34px]">
            Every CV, <span className="text-[#FF4D89]">read and sorted</span>{' '}
            before you open it.
          </h2>
          <p className="m-0 max-w-[440px] text-[15px] leading-relaxed text-white/65">
            Specialization, seniority and years of experience are pulled from each
            file, so you can filter hundreds of candidates in seconds.
          </p>
        </div>
      </aside>

      {/* Right Google OAuth panel */}
      <main className="flex min-w-0 flex-[1_1_440px] flex-col px-8 py-7 lg:px-16">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--t2)] transition-colors hover:text-[var(--br)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Careers page
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="flex w-full max-w-[400px] flex-col gap-6">
            <div>
              <h1 className="m-0 font-[family-name:var(--font-display)] text-[32px] font-semibold tracking-[-0.03em]">
                Welcome back
              </h1>
              <p className="mt-2 text-[15px] text-[var(--t2)]">
                Sign in with your invited Google workspace account to access the HR
                dashboard.
              </p>
            </div>

            {error === 'access_restricted' ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[var(--dg)]/40 bg-[var(--dg-bg)] p-4 text-sm"
              >
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--dg)]"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <strong className="font-semibold text-[var(--t)]">
                    Access Restricted — Invite Only
                  </strong>
                  <span className="text-[var(--t2)]">
                    This Google account is not on the authorized HR allowlist.
                    Contact your workspace administrator or sign in with an invited
                    account.
                  </span>
                </div>
              </div>
            ) : null}

            {error === 'oauth_cancelled' ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] p-4 text-sm"
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warn)]"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <strong className="font-semibold text-[var(--t)]">
                    Sign-in cancelled
                  </strong>
                  <span className="text-[var(--t2)]">
                    Google authentication was not completed. Please try again.
                  </span>
                </div>
              </div>
            ) : null}

            {error === 'service_unavailable' ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-[var(--dg)]/40 bg-[var(--dg-bg)] p-4 text-sm"
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--dg)]"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <strong className="font-semibold text-[var(--t)]">
                    Verification temporarily unavailable
                  </strong>
                  <span className="text-[var(--t2)]">
                    We could not verify workspace access right now. Please try
                    again in a moment.
                  </span>
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-[var(--b)] bg-[var(--s)] p-6">
              <GoogleSignInButton />
            </div>
          </div>
        </div>

        <p className="m-0 text-center text-[12.5px] text-[var(--t3)]">
          Access is limited to authorized HR staff.
        </p>
      </main>
    </div>
  );
}
