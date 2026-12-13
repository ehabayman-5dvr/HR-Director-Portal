import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, ChevronLeft, ShieldAlert } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-signin-button';
import { LoginCvShowcase } from '@/components/auth/login-cv-showcase';
import { ThemeToggle } from '@/components/theme-toggle';
import { getOptionalHrUser } from '@/lib/auth';

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  if (!error) {
    const hrUser = await getOptionalHrUser();
    if (hrUser) {
      redirect('/dashboard');
    }
  }

  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-[var(--bg)] text-[var(--t)] lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,1fr)]">
      {/* Left animated CV scanning & sorting showcase */}
      <LoginCvShowcase />

      {/* Right Google OAuth panel */}
      <main className="flex min-w-0 flex-col px-6 py-7 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 -ml-2 text-[13.5px] font-medium text-[var(--t2)] transition-colors hover:bg-[var(--s3)] hover:text-[var(--t)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Careers page
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-8">
          <div className="flex w-full max-w-[400px] flex-col gap-6">
            <div className="flex items-center gap-3 lg:hidden">
              <Image
                src="/brand/logo-dark.png"
                alt="5D VR"
                width={44}
                height={44}
                priority
                className="brand-mark-dark h-11 w-11 object-contain"
              />
              <Image
                src="/brand/logo-light.png"
                alt="5D VR"
                width={44}
                height={44}
                priority
                className="brand-mark-light h-11 w-11 object-contain"
              />
              <div className="flex flex-col leading-tight">
                <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold">
                  5D Talent
                </strong>
                <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--t3)]">
                  HR WORKSPACE
                </span>
              </div>
            </div>

            <div>
              <h1 className="m-0 font-[family-name:var(--font-display)] text-[30px] font-semibold tracking-[-0.03em] sm:text-[32px]">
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
