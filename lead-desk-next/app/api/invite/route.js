import { requireAdmin, createAdminClient, isEmail, findUserByEmail, linkCounsellor } from '@/lib/team';

export const runtime = 'nodejs';

// A team head invites a counsellor by email and links the account to their name in Setup.
// Body: { email, counsellorId, name? }
export async function POST(request) {
  const { error } = await requireAdmin();
  if (error) return error;

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); }
  const email = String(body.email || '').trim().toLowerCase();
  const counsellorId = String(body.counsellorId || '').trim();
  const name = String(body.name || '').trim().slice(0, 60);
  if (!isEmail(email)) return Response.json({ error: 'That email doesn\'t look right.' }, { status: 400 });
  if (!counsellorId) return Response.json({ error: 'Which counsellor is this for?' }, { status: 400 });

  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  let userId, existing = false;
  const { data, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${site}/auth/callback?next=/set-password`,
    data: { display_name: name },
  });
  if (inviteError) {
    if (!/already|registered|exists/i.test(inviteError.message)) {
      return Response.json({ error: `Couldn't send the invite: ${inviteError.message}` }, { status: 502 });
    }
    const user = await findUserByEmail(admin, email);
    if (!user) return Response.json({ error: 'That account exists but could not be found.' }, { status: 502 });
    userId = user.id; existing = true;
  } else {
    userId = data.user.id;
  }

  // Keep the role of anyone already on the team (an admin stays an admin).
  const { data: current } = await admin.from('members').select('role').eq('user_id', userId).maybeSingle();
  const { error: memberError } = await admin.from('members').upsert({
    user_id: userId, email, display_name: name || null,
    role: current ? current.role : 'counsellor', counsellor_id: counsellorId, active: true,
  }, { onConflict: 'user_id' });
  if (memberError) return Response.json({ error: memberError.message }, { status: 500 });

  try { await linkCounsellor(admin, counsellorId, userId, email); }
  catch (e) { return Response.json({ error: `Invited, but linking failed: ${e.message}` }, { status: 500 }); }

  return Response.json({ ok: true, existing, userId });
}
