import { createBrowserClient } from '@supabase/ssr';

let client;
/** Supabase client for the browser (one per page). */
export function createClient() {
  if (!client) client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return client;
}
