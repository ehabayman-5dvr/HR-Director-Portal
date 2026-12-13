'use client';

import * as React from 'react';
import Link from 'next/link';
import { LayoutGrid, Loader2, LogOut } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createSupabaseBrowserClient } from '@/lib/supabase-browser';
import { getInitials } from '@/lib/utils';
import type { HrUser } from '@/lib/auth-core';

interface UserAccountMenuProps {
  user: HrUser;
  showDashboardLink?: boolean;
}

export function UserAccountMenu({ user, showDashboardLink = false }: UserAccountMenuProps) {
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const displayName = user.fullName || user.email.split('@')[0] || 'HR User';
  const initials = getInitials(user.fullName || user.email);

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);

    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Proceed to server sign-out even if browser client fails
    }

    try {
      await fetch('/auth/signout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // Continue to hard navigation to clear client router cache
    }

    window.location.assign('/login');
  }

  return (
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
          <span className="hidden max-w-[160px] truncate sm:inline">{displayName}</span>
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
        {showDashboardLink ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/dashboard" className="flex w-full items-center gap-2">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                CV Library
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          disabled={isSigningOut}
          onSelect={(event) => {
            event.preventDefault();
            void handleSignOut();
          }}
          className="flex w-full items-center gap-2 text-[var(--dg)]"
        >
          {isSigningOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
