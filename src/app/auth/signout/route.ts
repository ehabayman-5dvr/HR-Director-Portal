import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

export async function POST(request: NextRequest) {
  const isJson =
    request.headers.get('accept')?.includes('application/json') ||
    request.headers.get('sec-fetch-mode') === 'cors';

  const response = isJson
    ? NextResponse.json({ ok: true }, { status: 200 })
    : NextResponse.redirect(new URL('/login', request.url), { status: 303 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (url && publishableKey) {
    try {
      const supabase = createServerClient(url, publishableKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      });
      await supabase.auth.signOut();
    } catch {
      // Fall back to explicit cookie clearing below
    }
  }

  // Ensure any Supabase auth chunk cookies are cleared on the response
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.delete(cookie.name);
    }
  }

  return response;
}
