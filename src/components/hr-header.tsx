'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { useTheme } from '@/components/theme-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn, getInitials } from '@/lib/utils';
import type { HrUser } from '@/lib/auth-core';

interface HrHeaderProps {
  user: HrUser;
}

export function HrHeader({ user }: HrHeaderProps) {
  const pathname = usePathname();
  const { theme } = useTheme();

  const displayName = user.fullName || user.email.split('@')[0] || 'HR User';
  const initials = getInitials(user.fullName || user.email);
  const isLibraryActive = pathname === '/dashboard' || pathname.startsWith('/cv/');

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--b)] bg-[var(--s)] px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="flex items-center gap-3">
          <Image
            src={theme === 'light' ? '/brand/logo-light.png' : '/brand/logo-dark.png'}
            alt="5D VR"
            width={34}
            height={34}
            priority
            className="h-[34px] w-[34px] object-contain"
          />
          <span className="h-[26px] w-px bg-[var(--b2)]" aria-hidden="true" />
          <span className="flex flex-col leading-tight">
            <strong className="font-[family-name:var(--font-display)] text-[15px] font-semibold text-[var(--t)]">
              5D Talent
            </strong>
            <span className="text-[11px] tracking-[0.08em] text-[var(--t3)]">
              HR WORKSPACE
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="ml-4 flex items-center gap-1 text-[13.5px] font-semibold">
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

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="flex cursor-pointer items-center gap-2.5 rounded-full border border-[var(--b)] bg-[var(--s)] py-1 pl-1 pr-3 text-[13px] font-semibold text-[var(--t)] transition-colors hover:border-[var(--b2)] hover:bg-[var(--s2)]"
            >
              <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#2C8C9E] text-xs font-bold text-white">
                {initials}
              </span>
              <span className="hidden max-w-[160px] truncate sm:inline">
                {displayName}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-[var(--t)]">{displayName}</span>
              <span className="truncate text-[11px] font-normal text-[var(--t3)]">
                {user.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <form action="/auth/signout" method="post">
              <DropdownMenuItem asChild>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 text-left text-[var(--dg)]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
