// Tests the Supabase adapter against a small pretend Supabase (no network needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, makeUser, makeSample, toAppError } from '../lib/desk/adapter.js';

/** A tiny stand-in for the Supabase client: one shared table and one realtime bus. */
function fakeSupabase(shared, { denyWrite = () => false } = {}) {
  const listeners = [];
  shared.bus = shared.bus || [];
  const emit = (eventType, row, old) => shared.bus.forEach((fn) => fn({ eventType, new: row, old }));
  function query(table) {
    const filters = []; let op = 'select', payload = null, single = false;
    const run = async () => {
      const rows = (shared[table] = shared[table] || []);
      const match = (r) => filters.every(([k, v, inList]) => (inList ? v.includes(r[k]) : r[k] === v));
      if (op === 'select') { const out = rows.filter(match); return { data: single ? out[0] || null : out, error: null }; }
      if (op === 'upsert') {
        if (denyWrite(payload)) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
        const i = rows.findIndex((r) => r.collection === payload.collection && r.id === payload.id);
        if (i >= 0) rows[i] = { ...payload }; else rows.push({ ...payload });
        emit(i >= 0 ? 'UPDATE' : 'INSERT', { ...payload }, {}); return { data: null, error: null };
      }
      if (op === 'delete') {
        const gone = rows.filter(match); shared[table] = rows.filter((r) => !match(r));
        gone.forEach((r) => emit('DELETE', {}, { collection: r.collection, id: r.id })); return { data: null, error: null };
      }
    };
    const q = {
      select() { return q; }, order() { return q; },
      eq(k, v) { filters.push([k, v]); return q; }, in(k, v) { filters.push([k, v, true]); return q; },
      maybeSingle() { single = true; return run(); },
      upsert(p) { op = 'upsert'; payload = p; return run(); },
      delete() { op = 'delete'; return q; },
      then(res, rej) { return run().then(res, rej); },
    };
    return q;
  }
  return {
    from: query,
    channel() {
      const ch = { on(_e, _f, fn) { shared.bus.push(fn); listeners.push(fn); return ch; }, subscribe(cb) { setTimeout(() => cb('SUBSCRIBED'), 0); return ch; } };
      return ch;
    },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 5));

test('two people see each other\'s changes live', async () => {
  const shared = { docs: [{ collection: 'leads', id: 'L1', data: { name: 'Nikhil' } }] };
  const a = makeDb(fakeSupabase(shared)), b = makeDb(fakeSupabase(shared));
  const seenB = [];
  b.collection('leads').onSnapshot((snap) => seenB.push(snap.docs.map((d) => d.data().name).sort().join(',')));
  await tick();
  assert.equal(seenB.at(-1), 'Nikhil');
  await a.collection('leads').doc('L2').set({ name: 'Fathima' });
  await tick();
  assert.equal(seenB.at(-1), 'Fathima,Nikhil');
  await a.doc('leads/L1').delete();
  await tick();
  assert.equal(seenB.at(-1), 'Fathima');
});

test('a single document, missing then created', async () => {
  const shared = { docs: [] };
  const db = makeDb(fakeSupabase(shared));
  const seen = [];
  db.doc('config/settings').onSnapshot((s) => seen.push(s.exists ? s.data().v : 'missing'));
  await tick();
  assert.deepEqual(seen, ['missing']);
  await db.doc('config/settings').set({ v: 2 });
  await tick();
  assert.equal(seen.at(-1), 2);
});

test('a refused write rejects with permission_denied and changes nothing', async () => {
  const shared = { docs: [] };
  const db = makeDb(fakeSupabase(shared, { denyWrite: (p) => p.collection === 'config' }));
  await assert.rejects(db.doc('config/settings').set({ hack: 1 }), (e) => e.code === 'permission_denied');
  assert.equal(shared.docs.length, 0);
});

test('unknown collections are refused', () => {
  const db = makeDb(fakeSupabase({ docs: [] }));
  assert.throws(() => db.collection('secrets'));
});

test('snapshots hand out copies, so the app cannot change the cache by accident', async () => {
  const shared = { docs: [{ collection: 'leads', id: 'L1', data: { name: 'A' } }] };
  const db = makeDb(fakeSupabase(shared));
  let snap; db.collection('leads').onSnapshot((s) => { snap = s; }); await tick();
  snap.docs[0].data().name = 'changed';
  assert.equal(snap.docs[0].data().name, 'A');
});

test('user: admins can edit, counsellors cannot; names come from members', async () => {
  const shared = { members: [{ user_id: 'u2', email: 'hafeefa@x.com', display_name: 'Hafeefa' }] };
  const sb = fakeSupabase(shared);
  const admin = makeUser(sb, { user: { id: 'u1', email: 'head@x.com' }, member: { role: 'admin', email: 'head@x.com' } });
  const coun = makeUser(sb, { user: { id: 'u2', email: 'hafeefa@x.com' }, member: { role: 'counsellor', display_name: 'Hafeefa' } });
  assert.equal((await admin.me()).canEdit, true);
  assert.equal((await coun.me()).canEdit, false);
  assert.equal((await coun.me()).name, 'Hafeefa');
  const ps = await admin.profiles(['u2', 'nobody']);
  assert.equal(ps.u2.name, 'Hafeefa');
  assert.equal(ps.nobody.name, '');
});

test('Nyx streams text and maps errors', async () => {
  const chunks = ['Hel', 'lo'];
  const fakeFetch = async () => ({ ok: true, body: { getReader: () => ({ read: async () => (chunks.length ? { value: new TextEncoder().encode(chunks.shift()), done: false } : { done: true }) }) } });
  const seen = [];
  const out = await makeSample({ fetchImpl: fakeFetch })([{ role: 'user', content: 'hi' }], { onText: ({ text }) => seen.push(text) });
  assert.equal(out.text, 'Hello');
  assert.deepEqual(seen, ['Hel', 'Hello']);
  await assert.rejects(makeSample({ fetchImpl: async () => ({ ok: false, status: 401 }) })([]), (e) => e.code === 'not_granted');
  await assert.rejects(makeSample({ fetchImpl: async () => ({ ok: false, status: 429 }) })([]), (e) => e.code === 'rate_limited');
});

test('error mapping', () => {
  assert.equal(toAppError({ code: '42501', message: 'x' }).code, 'permission_denied');
  assert.equal(toAppError({ message: 'network down' }).code, 'unavailable');
});
