import { NextResponse } from 'next/server';
import { createSupabaseServerClient, getVerifiedHrSession } from '@/lib/auth';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const oauthError = requestUrl.searchParams.get('error');

  if (oauthError) {
    return NextResponse.redirect(new URL('/login?error=oauth_cancelled', requestUrl.origin));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=oauth_cancelled', requestUrl.origin));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      return NextResponse.redirect(new URL('/login?error=oauth_cancelled', requestUrl.origin));
    }

    const verification = await getVerifiedHrSession();
    if (verification.status === 'authorized') {
      return NextResponse.redirect(new URL('/dashboard', requestUrl.origin));
    }
    if (verification.status === 'forbidden') {
      return NextResponse.redirect(new URL('/login?error=access_restricted', requestUrl.origin));
    }
    if (verification.status === 'error') {
      return NextResponse.redirect(new URL('/login?error=service_unavailable', requestUrl.origin));
    }

    return NextResponse.redirect(new URL('/login', requestUrl.origin));
  } catch {
    return NextResponse.redirect(new URL('/login?error=service_unavailable', requestUrl.origin));
  }
}
