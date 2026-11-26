import { getMember, createAdminClient } from '@/lib/supabase/server';

/** The signed-in admin, or a ready-made error response. */
export async function requireAdmin() {
  const { user, member } = await getMember();
  if (!user) return { error: Response.json({ error: 'Not signed in' }, { status: 401 }) };
  if (!member || member.role !== 'admin') return { error: Response.json({ error: 'Only a team head can do this.' }, { status: 403 }) };
  return { user, member };
}

export const isEmail = (e) => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** Find an existing account by email (Supabase has no direct lookup, so page through). */
export async function findUserByEmail(admin, email) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => (u.email || '').toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Point a counsellor in Setup at an account (the uid field the Lead Desk uses to recognise people). */
export async function linkCounsellor(admin, counsellorId, userId, email) {
  const { data: row, error } = await admin.from('docs').select('data').eq('collection', 'config').eq('id', 'settings').maybeSingle();
  if (error) throw error;
  const settings = (row && row.data) || {};
  const list = Array.isArray(settings.counsellors) ? settings.counsellors : [];
  list.forEach((c) => { if (c.uid === userId && c.id !== counsellorId) c.uid = ''; }); // one counsellor per account
  const c = list.find((x) => x.id === counsellorId);
  if (!c) return false;
  c.uid = userId;
  if (email && !c.email) c.email = email;
  settings.counsellors = list;
  const { error: e2 } = await admin.from('docs').upsert({ collection: 'config', id: 'settings', data: settings }, { onConflict: 'collection,id' });
  if (e2) throw e2;
  return true;
}

export { createAdminClient };
