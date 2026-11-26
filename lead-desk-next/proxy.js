import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Runs before every page: keeps the Supabase login fresh and sends signed-out people to /login.
export async function proxy(request) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  // /set-password is public because invite links carry the login in the address, which only the page can read.
  const isPublic = path.startsWith('/login') || path.startsWith('/auth') || path.startsWith('/set-password') || path.startsWith('/api');

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Skip static files and images.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets/|desk/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js|css)$).*)'],
};
