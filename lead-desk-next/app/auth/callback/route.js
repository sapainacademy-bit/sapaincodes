import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/desk');

// Email links land here. Supports both link styles Supabase sends:
//   ?code=…                          (sign-up confirmation, password reset)
//   ?token_hash=…&type=invite|recovery|signup|email
export async function GET(request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const supabase = await createClient();

  let error = null;
  if (code) ({ error } = await supabase.auth.exchangeCodeForSession(code));
  else if (tokenHash && type) ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  else return NextResponse.redirect(new URL(next === '/desk' ? '/set-password' : next, url.origin)); // #access_token links: the page handles them

  if (error) return NextResponse.redirect(new URL('/login?error=link', url.origin));
  const dest = type === 'invite' || type === 'recovery' ? '/set-password' : next;
  return NextResponse.redirect(new URL(dest, url.origin));
}
