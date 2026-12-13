'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border border-[var(--b)] bg-[var(--s2)] p-[3px]',
        className
      )}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-label="Switch to light mode"
        aria-pressed={theme === 'light'}
        className={cn(
          'grid h-[26px] w-[26px] place-items-center rounded-full transition-colors cursor-pointer',
          theme === 'light'
            ? 'bg-[var(--s3)] text-[var(--br)]'
            : 'text-[var(--t3)] hover:text-[var(--t)]'
        )}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-label="Switch to dark mode"
        aria-pressed={theme === 'dark'}
        className={cn(
          'grid h-[26px] w-[26px] place-items-center rounded-full transition-colors cursor-pointer',
          theme === 'dark'
            ? 'bg-[var(--s3)] text-[var(--br)]'
            : 'text-[var(--t3)] hover:text-[var(--t)]'
        )}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
