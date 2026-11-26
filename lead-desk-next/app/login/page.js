'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const supabase = createClient();
  const [mode, setMode] = useState('login'); // login | forgot | first
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'That email and password don\'t match.' : error.message);
        window.location.href = '/desk';
        return;
      }
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/set-password` });
        if (error) throw error;
        setMsg({ ok: true, text: 'If that email is on the team, a link to set a new password is on its way.' });
      }
      if (mode === 'first') {
        if (password.length < 8) throw new Error('Use at least 8 characters.');
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/callback?next=/desk` } });
        if (error) throw new Error(/not allowed|disabled/i.test(error.message) ? 'New sign-ups are switched off. Ask your team head for an invite.' : error.message);
        if (data.session) { window.location.href = '/desk'; return; }
        setMsg({ ok: true, text: 'Check your email and press the link to confirm. Then you\'ll be asked to set yourself up as the admin.' });
      }
    } catch (err) {
      setMsg({ ok: false, text: err.message || 'Something went wrong. Try again.' });
    }
    setBusy(false);
  }

  const title = mode === 'forgot' ? 'Reset your password' : mode === 'first' ? 'Create the admin account' : 'Log in';
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand"><img src="/assets/nyx-avatar.webp" alt="Nyx" /><span>sapAIn Lead Desk</span></div>
        <h1>{title}</h1>
        {mode === 'first' && <p className="small muted">Only for setting up the Lead Desk the first time. Everyone else gets an invite from their team head.</p>}
        <form onSubmit={submit}>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {mode !== 'forgot' && (
            <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode === 'first' ? 'new-password' : 'current-password'} required minLength={mode === 'first' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          )}
          {msg && <div className={'auth-msg' + (msg.ok ? '' : ' err')} role="alert">{msg.text}</div>}
          <button className="btn gold auth-wide" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'forgot' ? 'Send reset link' : mode === 'first' ? 'Create account' : 'Log in'}</button>
        </form>
        <div className="auth-links">
          {mode === 'login'
            ? <><button onClick={() => { setMode('forgot'); setMsg(null); }}>Forgot password?</button><button onClick={() => { setMode('first'); setMsg(null); }}>First-time setup</button></>
            : <button onClick={() => { setMode('login'); setMsg(null); }}>Back to log in</button>}
        </div>
      </div>
    </main>
  );
}
