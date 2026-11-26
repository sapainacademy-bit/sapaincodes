// Connects the Lead Desk screens to Supabase and the serverless API.
// The screens talk to `window.claude.use(name)` (the same interface they use on claude.ai);
// this file answers those calls: db (live data), user (who is signed in), sample (Nyx), downloads.

const COLLECTIONS = ['leads', 'config', 'reports', 'profiles', 'admin', 'intake', 'requests'];

/** Map a Supabase/PostgREST error to the error codes the Lead Desk understands. */
export function toAppError(err) {
  const msg = (err && (err.message || err.details)) || 'Request failed';
  const code = err && (err.code === '42501' || /row-level security|permission/i.test(msg)) ? 'permission_denied'
    : err && /JWT|auth/i.test(msg) ? 'unauthenticated' : 'unavailable';
  return Object.assign(new Error(msg), { code });
}

/**
 * The live document store. Same shape the Lead Desk uses on claude.ai:
 *   db.collection('leads').onSnapshot(cb, onError)   db.collection('leads').doc(id).set(data)
 *   db.doc('config/settings').onSnapshot(cb)         db.doc(path).set(data) / .delete()
 * Every change made by anyone arrives through one Supabase Realtime channel.
 */
export function makeDb(supabase, { channelName = 'lead-desk-docs' } = {}) {
  const cache = new Map();            // "collection/id" -> data
  const loaded = new Set();           // collections fetched in full
  const collSubs = new Map();         // collection -> Set<{cb, err}>
  const docSubs = new Map();          // "collection/id" -> Set<{cb, err}>
  let channel = null, subscribedOnce = false;

  const key = (c, id) => `${c}/${id}`;
  const split = (path) => { const i = String(path).indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const collSnap = (c) => ({
    docs: [...cache.entries()].filter(([k]) => k.startsWith(c + '/')).map(([k, data]) => ({ id: k.slice(c.length + 1), data: () => clone(data) })),
    metadata: { fromCache: false },
  });
  const docSnap = (k) => ({ exists: cache.has(k), data: () => clone(cache.get(k)), metadata: { fromCache: false } });

  function emit(c, id) {
    (collSubs.get(c) || []).forEach((s) => { try { s.cb(collSnap(c)); } catch (e) { console.error(e); } });
    const k = key(c, id);
    if (id != null) (docSubs.get(k) || []).forEach((s) => { try { s.cb(docSnap(k)); } catch (e) { console.error(e); } });
  }

  async function fetchCollection(c) {
    const { data, error } = await supabase.from('docs').select('id,data').eq('collection', c);
    if (error) throw toAppError(error);
    [...cache.keys()].filter((k) => k.startsWith(c + '/')).forEach((k) => cache.delete(k));
    (data || []).forEach((row) => cache.set(key(c, row.id), row.data));
    loaded.add(c);
  }
  async function fetchDoc(c, id) {
    const { data, error } = await supabase.from('docs').select('data').eq('collection', c).eq('id', id).maybeSingle();
    if (error) throw toAppError(error);
    if (data) cache.set(key(c, id), data.data); else cache.delete(key(c, id));
  }

  function onChange(payload) {
    const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
    if (!row || !row.collection || row.id == null) return;
    if (payload.eventType === 'DELETE') cache.delete(key(row.collection, row.id));
    else cache.set(key(row.collection, row.id), row.data);
    emit(row.collection, row.id);
  }

  async function refetchAll() {
    for (const c of loaded) { try { await fetchCollection(c); emit(c); } catch (e) { /* keep last good data */ } }
    for (const k of docSubs.keys()) { const [c, id] = split(k); if (!loaded.has(c)) { try { await fetchDoc(c, id); emit(c, id); } catch (e) { /* keep */ } } }
  }

  function ensureChannel() {
    if (channel) return;
    channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, onChange)
      .subscribe((status) => {
        // After a reconnect, fetch again so nothing missed while offline is lost.
        if (status === 'SUBSCRIBED') { if (subscribedOnce) refetchAll(); subscribedOnce = true; }
      });
  }

  function subscribe(map, k, cb, err) {
    const entry = { cb, err };
    if (!map.has(k)) map.set(k, new Set());
    map.get(k).add(entry);
    return () => map.get(k) && map.get(k).delete(entry);
  }

  function docRef(c, id) {
    if (!COLLECTIONS.includes(c)) throw new Error(`Unknown collection: ${c}`);
    const k = key(c, id);
    return {
      id,
      async set(data) {
        const { error } = await supabase.from('docs').upsert({ collection: c, id, data }, { onConflict: 'collection,id' });
        if (error) throw toAppError(error);
        cache.set(k, clone(data)); emit(c, id);
      },
      async delete() {
        const { error } = await supabase.from('docs').delete().eq('collection', c).eq('id', id);
        if (error) throw toAppError(error);
        cache.delete(k); emit(c, id);
      },
      async get() { await fetchDoc(c, id); return docSnap(k); },
      onSnapshot(cb, err) {
        ensureChannel();
        const off = subscribe(docSubs, k, cb, err);
        (loaded.has(c) ? Promise.resolve() : fetchDoc(c, id))
          .then(() => cb(docSnap(k)))
          .catch((e) => err && err(e));
        return off;
      },
    };
  }

  return {
    collection(c) {
      if (!COLLECTIONS.includes(c)) throw new Error(`Unknown collection: ${c}`);
      return {
        doc: (id) => docRef(c, id),
        onSnapshot(cb, err) {
          ensureChannel();
          const off = subscribe(collSubs, c, cb, err);
          fetchCollection(c).then(() => cb(collSnap(c))).catch((e) => err && err(e));
          return off;
        },
      };
    },
    doc(path) { const [c, id] = split(path); return docRef(c, id); },
    _cache: cache,
    _onChange: onChange,
  };
}

/** Who is signed in, and names for the people the screens show. */
export function makeUser(supabase, { user, member }) {
  const isAdmin = !!(member && member.role === 'admin');
  const nameOf = (m) => (m && (m.display_name || (m.email || '').split('@')[0])) || '';
  const me = { id: user.id, name: nameOf(member) || (user.email || '').split('@')[0], email: user.email || null, avatarUrl: '', color: '#888888', isOwner: isAdmin, canEdit: isAdmin };
  const known = new Map();
  if (member) known.set(user.id, member);
  return {
    me: async () => ({ ...me }),
    id: async () => user.id,
    name: async () => me.name,
    email: async () => me.email,
    isOwner: async () => isAdmin,
    canEdit: async () => isAdmin,
    can: async () => null,
    search: async () => [],
    async profiles(ids) {
      const list = [...new Set([].concat(ids || []))];
      const missing = list.filter((id) => !known.has(id));
      if (missing.length) {
        const { data } = await supabase.from('members').select('user_id,email,display_name').in('user_id', missing);
        (data || []).forEach((m) => known.set(m.user_id, m));
      }
      const out = {};
      list.forEach((id) => { const m = known.get(id); out[id] = { id, name: nameOf(m), email: (m && m.email) || null, avatarUrl: '', color: '#888888', isMe: id === user.id, guest: false }; });
      return out;
    },
  };
}

/** Nyx: send the conversation to /api/nyx and stream the answer back. */
export function makeSample({ fetchImpl = (...a) => fetch(...a) } = {}) {
  return async function sample(turns, opts = {}) {
    let res;
    try {
      res = await fetchImpl('/api/nyx', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ turns }) });
    } catch (e) { throw Object.assign(new Error('offline'), { code: 'upstream_error' }); }
    if (!res.ok) {
      const code = res.status === 401 || res.status === 403 ? 'not_granted' : res.status === 429 ? 'rate_limited' : res.status === 503 ? 'sampling_disabled' : 'upstream_error';
      throw Object.assign(new Error(`Nyx is unavailable (${res.status})`), { code });
    }
    let text = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader(); const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
        if (opts.onText) opts.onText({ text });
      }
    } else { text = await res.text(); if (opts.onText) opts.onText({ text }); }
    return { text };
  };
}

/** File downloads (the Excel CRM export). */
export const downloads = {
  async save({ filename, data, type }) {
    const blob = new Blob([data], { type: type || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { saved: true };
  },
};

/** Calls to the serverless API for team management (admins only; the server checks). */
export function makeTeamApi({ supabase, fetchImpl = (...a) => fetch(...a) }) {
  async function call(method, url, body) {
    const res = await fetchImpl(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
    return json;
  }
  return {
    async listMembers() {
      const { data, error } = await supabase.from('members').select('user_id,email,display_name,role,counsellor_id,active,created_at').order('created_at');
      if (error) throw toAppError(error);
      return data || [];
    },
    invite: (body) => call('POST', '/api/invite', body),
    setMember: (body) => call('PATCH', '/api/members', body),
  };
}
