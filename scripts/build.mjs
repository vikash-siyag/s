// Copies the static site into dist/ (what GitHub Pages serves).
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'dist');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
for (const p of ['index.html', 'content-index.json', 'src', 'content']) cpSync(join(ROOT, p), join(OUT, p), { recursive: true });
console.log('dist/ ready');
