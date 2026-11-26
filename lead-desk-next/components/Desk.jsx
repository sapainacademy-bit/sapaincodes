'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { SHELL } from '@/lib/desk/shell';
import { makeDb, makeUser, makeSample, downloads, makeTeamApi } from '@/lib/desk/adapter';

const XLSX_SRC = '/vendor/xlsx-0.18.5.full.min.js'; // SheetJS, served from this site

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = resolve; s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.body.appendChild(s);
  });
}

/** The Lead Desk screens, connected to Supabase. */
export default function Desk({ user, member }) {
  useEffect(() => {
    if (window.__LD_STARTED) return;          // React may run effects twice in development
    window.__LD_STARTED = true;
    const supabase = createClient();
    const db = makeDb(supabase);
    const userNs = makeUser(supabase, { user, member });
    const sample = makeSample();
    const team = makeTeamApi({ supabase });

    window.__LD = {
      hosted: true,
      signOut: async () => { await supabase.auth.signOut(); window.location.href = '/login'; },
      listMembers: team.listMembers,
      invite: team.invite,
      setMember: team.setMember,
    };
    window.claude = {
      use: async (name) => ({ db, user: userNs, sample, downloads }[name] || null),
    };

    loadScript(XLSX_SRC).catch(() => {}).then(() => loadScript('/desk/app.js'));
  }, [user, member]);

  return <div id="desk-root" dangerouslySetInnerHTML={{ __html: SHELL }} />;
}
