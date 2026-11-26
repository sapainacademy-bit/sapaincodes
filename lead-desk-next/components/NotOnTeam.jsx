'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Shown to someone who is signed in but not on the team yet. The very first person can claim admin. */
export default function NotOnTeam({ email }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function claim() {
    setBusy(true); setMsg('');
    const { data, error } = await supabase.rpc('claim_first_admin');
    setBusy(false);
    if (error) { setMsg('Something went wrong. Try again.'); return; }
    if (data) window.location.href = '/desk';
    else setMsg('The Lead Desk already has an admin. Ask them to invite you from Setup → Team.');
  }
  async function signOut() { await supabase.auth.signOut(); window.location.href = '/login'; }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand"><img src="/assets/nyx-avatar.webp" alt="Nyx" /><span>sapAIn Lead Desk</span></div>
        <h1>You're not on the team yet</h1>
        <p className="small muted">You're signed in as <b>{email}</b>. Ask your team head to invite you from Setup → Team.</p>
        <p className="small muted">Setting up the Lead Desk for the first time? The first person to claim it becomes the admin.</p>
        {msg && <div className="auth-msg">{msg}</div>}
        <button className="btn gold auth-wide" onClick={claim} disabled={busy}>{busy ? 'Checking…' : 'Set me up as the first admin'}</button>
        <div className="auth-links"><button onClick={signOut}>Log out</button></div>
      </div>
    </main>
  );
}
