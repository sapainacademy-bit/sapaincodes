'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Where invite and password-reset links land: the person chooses their password. */
export default function SetPasswordPage() {
  const supabase = createClient();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      // Some email links carry the session in the address (#access_token=…). Use it if present.
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (hash.get('access_token') && hash.get('refresh_token')) {
        await supabase.auth.setSession({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') });
        history.replaceState(null, '', '/set-password');
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) setMsg({ ok: false, text: 'This link has expired or was already used. Ask for a new invite, or use "Forgot password?" on the login page.' });
      setReady(!!user);
    })();
  }, [supabase]);

  async function submit(e) {
    e.preventDefault(); setMsg(null);
    if (password.length < 8) { setMsg({ ok: false, text: 'Use at least 8 characters.' }); return; }
    if (password !== again) { setMsg({ ok: false, text: 'The two passwords don\'t match.' }); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    window.location.href = '/desk';
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand"><img src="/assets/nyx-avatar.webp" alt="Nyx" /><span>sapAIn Lead Desk</span></div>
        <h1>Choose your password</h1>
        {ready && (
          <form onSubmit={submit}>
            <div className="field"><label htmlFor="pw">New password</label><input id="pw" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <div className="field"><label htmlFor="pw2">Type it again</label><input id="pw2" type="password" autoComplete="new-password" minLength={8} required value={again} onChange={(e) => setAgain(e.target.value)} /></div>
            {msg && <div className={'auth-msg' + (msg.ok ? '' : ' err')} role="alert">{msg.text}</div>}
            <button className="btn gold auth-wide" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and open the Lead Desk'}</button>
          </form>
        )}
        {!ready && msg && <div className="auth-msg err" role="alert">{msg.text}</div>}
        {!ready && <div className="auth-links"><a href="/login">Go to log in</a></div>}
      </div>
    </main>
  );
}
