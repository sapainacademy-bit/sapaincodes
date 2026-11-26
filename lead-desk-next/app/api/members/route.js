import { requireAdmin, createAdminClient } from '@/lib/team';

export const runtime = 'nodejs';

// A team head changes someone's role or removes their access.
// Body: { userId, role?: 'admin' | 'counsellor', active?: boolean }
export async function PATCH(request) {
  const { error, user } = await requireAdmin();
  if (error) return error;

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); }
  const userId = String(body.userId || '');
  const patch = {};
  if (body.role !== undefined) {
    if (!['admin', 'counsellor'].includes(body.role)) return Response.json({ error: 'Unknown role' }, { status: 400 });
    patch.role = body.role;
  }
  if (body.active !== undefined) patch.active = !!body.active;
  if (!userId || !Object.keys(patch).length) return Response.json({ error: 'Nothing to change' }, { status: 400 });
  if (userId === user.id) return Response.json({ error: 'You can\'t change your own access. Ask another team head.' }, { status: 400 });

  const admin = createAdminClient();
  const { data: target } = await admin.from('members').select('role,active').eq('user_id', userId).maybeSingle();
  if (!target) return Response.json({ error: 'That person isn\'t on the team.' }, { status: 404 });

  // Never leave the team without an active team head.
  const losesAdmin = target.role === 'admin' && target.active && (patch.role === 'counsellor' || patch.active === false);
  if (losesAdmin) {
    const { count } = await admin.from('members').select('user_id', { count: 'exact', head: true }).eq('role', 'admin').eq('active', true);
    if ((count || 0) <= 1) return Response.json({ error: 'The team needs at least one team head.' }, { status: 400 });
  }

  const { error: e } = await admin.from('members').update(patch).eq('user_id', userId);
  if (e) return Response.json({ error: e.message }, { status: 500 });
  return Response.json({ ok: true });
}
