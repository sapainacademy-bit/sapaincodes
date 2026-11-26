// Moves the Lead Desk data from the claude.ai version into Supabase.
// Usage:
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-data.mjs data/leaddesk-export.json
// Safe to run again: documents are written by id, so a second run updates rather than duplicates.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const file = process.argv[2];
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!file || !url || !key) {
  console.error('Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-data.mjs <export.json>');
  process.exit(1);
}

const ALLOWED = ['leads', 'config', 'reports', 'profiles', 'admin', 'intake', 'requests'];
const { docs } = JSON.parse(readFileSync(file, 'utf8'));
const rows = [];
for (const [collection, items] of Object.entries(docs || {})) {
  if (!ALLOWED.includes(collection)) { console.warn(`Skipping unknown collection "${collection}"`); continue; }
  for (const [id, data] of Object.entries(items || {})) {
    // Account links from claude.ai don't exist in Supabase: counsellors are invited again.
    if (collection === 'config' && id === 'settings' && Array.isArray(data.counsellors)) {
      data.counsellors = data.counsellors.map(({ uid, ...c }) => c);
    }
    if (collection === 'profiles' || collection === 'requests') continue; // keyed by old claude.ai accounts
    rows.push({ collection, id, data });
  }
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
for (let i = 0; i < rows.length; i += 200) {
  const { error } = await supabase.from('docs').upsert(rows.slice(i, i + 200), { onConflict: 'collection,id' });
  if (error) { console.error('Import failed:', error.message); process.exit(1); }
}
const count = (c) => rows.filter((r) => r.collection === c).length;
console.log(`Imported ${rows.length} documents: ${count('leads')} leads, ${count('config')} settings, ${count('reports')} daily reports, ${count('admin')} admin.`);
console.log('Next: log in as the admin, then Setup → Team → link yourself to your counsellor name and invite the others.');
