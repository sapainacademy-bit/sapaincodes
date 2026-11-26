// Copies the Lead Desk screens from the single-file version into this Next.js app.
// Usage: node scripts/sync-legacy.mjs ../lead-desk/public/index.html
// Writes: app/desk.css, lib/desk/shell.js, public/desk/app.js
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) { console.error('Give the path to the Lead Desk index.html'); process.exit(1); }
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(src, 'utf8');

const css = html.match(/<style>([\s\S]*?)<\/style>/);
const body = html.match(/<body>([\s\S]*?)<script>/);
const app = html.match(/<body>[\s\S]*?<script>([\s\S]*?)<\/script>\s*<\/body>/);
if (!css || !body || !app) { console.error('Could not find the style, body or script in that file.'); process.exit(1); }

const write = (rel, text) => { const f = join(root, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); console.log(`✓ ${rel} (${Math.round(text.length / 1024)} KB)`); };
write('app/desk.css', '/* Copied from the Lead Desk by scripts/sync-legacy.mjs. Edit the source, then sync again. */\n' + css[1].trim() + '\n');
write('lib/desk/shell.js', '// Copied from the Lead Desk by scripts/sync-legacy.mjs.\nexport const SHELL = ' + JSON.stringify(body[1].trim()) + ';\n');
write('public/desk/app.js', '/* Copied from the Lead Desk by scripts/sync-legacy.mjs. */\n' + app[1].trim() + '\n');
