// Checks that the Lead Desk page is ready to publish:
// the app script parses, and every file the page points to exists.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const html = readFileSync(join(root, 'index.html'), 'utf8');
let failed = false;

// 1. Every inline <script> block must be valid JavaScript.
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach((code, i) => {
  try { new Function(code); }
  catch (e) { failed = true; console.error(`✗ Inline script ${i + 1}: ${e.message}`); }
});
console.log(`✓ ${scripts.length} inline script(s) parse`);

// 2. Every local asset the page uses must exist.
const assets = [...new Set([...html.matchAll(/['"(](assets\/[\w.\-\/]+)['")]/g)].map(m => m[1]))];
for (const a of assets) {
  if (!existsSync(join(root, a))) { failed = true; console.error(`✗ Missing file: public/${a}`); }
}
console.log(`✓ ${assets.length} asset(s) found: ${assets.join(', ')}`);

if (failed) { console.error('Check failed.'); process.exit(1); }
console.log('All checks passed.');
