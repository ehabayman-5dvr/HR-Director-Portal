import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { inArray } from 'drizzle-orm';
import { db } from '@/db';
import { allowedUsers } from '@/db/schema';
import {
  getAllowlistKeys,
  resolveAllowlistMatch,
  verifyAllowlistedSession,
  type AllowlistVerificationResult,
  type HrUser,
} from '@/lib/auth-core';

export type { HrUser, AllowlistVerificationResult };

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.'
    );
  }
  return { url, publishableKey };
}

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where cookie mutation is disallowed; middleware refreshes cookies.
        }
      },
    },
  });
}

async function lookupAllowedUser(normalizedEmail: string) {
  const keys = getAllowlistKeys(normalizedEmail);
  const rows = await db
    .select({ email: allowedUsers.email, role: allowedUsers.role })
    .from(allowedUsers)
    .where(inArray(allowedUsers.email, keys))
    .limit(2);

  return resolveAllowlistMatch(normalizedEmail, rows);
}

export async function getVerifiedHrSession(): Promise<AllowlistVerificationResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { status: 'unauthenticated' };
  }

  const fullName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === 'string'
        ? user.user_metadata.name
        : null;

  const avatarUrl =
    typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null;

  return verifyAllowlistedSession(
    { email: user.email, fullName, avatarUrl },
    {
      lookup: lookupAllowedUser,
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }
  );
}

/**
 * Server Component / Layout guard for protected HR routes.
 */
export async function requireHrUser(): Promise<HrUser> {
  const result = await getVerifiedHrSession();
  if (result.status === 'authorized') {
    return result.user;
  }
  if (result.status === 'forbidden') {
    redirect('/login?error=access_restricted');
  }
  if (result.status === 'error') {
    redirect('/login?error=service_unavailable');
  }
  redirect('/login');
}

/**
 * Route Handler guard for protected /api/documents/* endpoints.
 */
export async function requireHrApiUser(): Promise<
  { user: HrUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const result = await getVerifiedHrSession();
  if (result.status === 'authorized') {
    return { user: result.user };
  }
  if (result.status === 'forbidden') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Access restricted to allowlisted HR accounts.' },
        { status: 403 }
      ),
    };
  }
  if (result.status === 'error') {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unable to verify authorization right now.' },
        { status: 503 }
      ),
    };
  }
  return {
    errorResponse: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
  };
}

/**
 * Non-throwing optional HR session check for public pages (e.g. `/` and `/login`).
 * Returns null without hitting PostgreSQL when no Supabase session cookie exists.
 */
export async function getOptionalHrUser(): Promise<HrUser | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return null;
  }

  try {
    const result = await getVerifiedHrSession();
    return result.status === 'authorized' ? result.user : null;
  } catch {
    return null;
  }
}
