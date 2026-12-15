'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserAccountMenu } from '@/components/user-account-menu';
import { cn } from '@/lib/utils';
import type { HrUser } from '@/lib/auth-core';

interface HrHeaderProps {
  user: HrUser;
}

export function HrHeader({ user }: HrHeaderProps) {
  const pathname = usePathname();
  const isLibraryActive = pathname === '/dashboard' || pathname.startsWith('/cv/');

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--b)] bg-[var(--s)]/85 px-6 backdrop-blur-md lg:px-8">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="flex items-center gap-3">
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
            <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold text-[var(--t)]">
              5D Talent
            </strong>
            <span className="text-[11px] uppercase tracking-[0.08em] text-[var(--t3)]">
              HR WORKSPACE
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="ml-4 flex items-center gap-1 text-[13.5px] font-semibold"
        >
          <Link
            href="/dashboard"
            className={cn(
              'rounded-lg px-3 py-1.5 transition-colors',
              isLibraryActive
                ? 'bg-[var(--s3)] text-[var(--t)]'
                : 'text-[var(--t2)] hover:text-[var(--br)]'
            )}
          >
            CV Library
          </Link>
          <Link
            href="/"
            className="rounded-lg px-3 py-1.5 text-[var(--t2)] transition-colors hover:text-[var(--br)]"
          >
            Careers page
          </Link>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />
        <UserAccountMenu user={user} />
      </div>
    </header>
  );
}
