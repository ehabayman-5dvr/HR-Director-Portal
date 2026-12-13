import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/auth';

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Still redirect to login so the user can re-authenticate cleanly
  }
  return NextResponse.redirect(new URL('/login', requestUrl.origin), { status: 303 });
}
