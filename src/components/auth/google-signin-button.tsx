'use client';

import * as React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase-browser';
import { Button } from '@/components/ui/button';

export function GoogleSignInButton() {
  const [isLoading, setIsLoading] = React.useState(false);
  const [clientError, setClientError] = React.useState<string | null>(null);

  async function handleGoogleSignIn() {
    setIsLoading(true);
    setClientError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setClientError(error.message);
        setIsLoading(false);
      }
    } catch (err) {
      setClientError(
        err instanceof Error ? err.message : 'Unable to start Google sign-in right now.'
      );
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="primary"
        size="lg"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="w-full"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Redirecting to Google…
          </>
        ) : (
          <>
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.48-1.7 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.88s2.59-5.88 5.76-5.88c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.1 3.2 3 7.3 3 12.55s4.1 9.35 9.17 9.35c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.06-.16-1.85z"
              />
            </svg>
            Continue with Google
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>
      {clientError ? (
        <p role="alert" className="text-xs text-[var(--dg)]">
          {clientError}
        </p>
      ) : null}
    </div>
  );
}
