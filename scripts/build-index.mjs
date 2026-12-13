// Scans /content and writes content-index.json. Zero dependencies.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const TYPES = { '.md': 'md', '.html': 'html', '.htm': 'html', '.pdf': 'pdf' };

const pretty = (s) => s.replace(/^\d+[-_]?/, '').replace(/^(ch|class)-?/i, (m) => m.toLowerCase() === 'class-' ? 'Class ' : '').replace(/[-_]+/g, ' ').trim().replace(/^./, (c) => c.toUpperCase());
const num = (s) => { const m = /^(?:ch-?|class-)?(\d+)/i.exec(s); return m ? +m[1] : 999; };
const dirs = (p) => readdirSync(p).filter((n) => !n.startsWith('.') && statSync(join(p, n)).isDirectory()).sort();
const readMeta = (p) => { const f = join(p, 'meta.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; };
const byOrder = (a, b) => a.order - b.order || a.id.localeCompare(b.id);

export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const k = /^([A-Za-z_]+):\s*(.*)$/.exec(line);
    if (!k) continue;
    let v = k[2].trim();
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    else if (/^\d+$/.test(v)) v = +v;
    else v = v.replace(/^["']|["']$/g, '');
    out[k[1]] = v;
  }
  return out;
}

function node(dir, id, level) {
  const m = readMeta(dir);
  return { id, title_en: m.title_en || pretty(id), title_hi: m.title_hi || '', icon: m.icon || '', order: m.order ?? num(id), meta: m };
}

function lessonsOf(dir, meta) {
  const overrides = meta.lessons || {};
  const out = [];
  for (const file of readdirSync(dir).sort()) {
    const type = TYPES[extname(file).toLowerCase()];
    if (!type || file.startsWith('.') || file === 'formulas.md') continue;
    const full = join(dir, file);
    let fm = {}, titleGuess = '';
    if (type === 'md') fm = parseFrontmatter(readFileSync(full, 'utf8'));
    if (type === 'html') titleGuess = (/<title>([^<]*)/i.exec(readFileSync(full, 'utf8')) || [])[1]?.trim() || '';
    const o = overrides[file] || {};
    const id = basename(file, extname(file));
    out.push({
      id, file, type: fm.type || type,
      title_en: o.title_en || fm.title || titleGuess || pretty(id),
      title_hi: o.title_hi || fm.title_hi || '',
      order: o.order ?? fm.order ?? num(id),
      duration: o.duration ?? fm.duration ?? null,
      tags: o.tags || fm.tags || [],
      teacher_notes: fm.teacher_notes || o.teacher_notes || '',
    });
  }
  return out.sort(byOrder);
}

export function buildIndex() {
  const classes = [];
  if (!existsSync(CONTENT)) return { generated: new Date().toISOString(), classes };
  for (const c of dirs(CONTENT)) {
    const cn = node(join(CONTENT, c), c);
    cn.subjects = dirs(join(CONTENT, c)).map((s) => {
      const sp = join(CONTENT, c, s), sn = node(sp, s);
      sn.chapters = dirs(sp).map((h) => {
        const hp = join(sp, h), hn = node(hp, h);
        hn.lessons = lessonsOf(hp, hn.meta);
        hn.hasFormulas = existsSync(join(hp, 'formulas.md'));
        delete hn.meta; return hn;
      }).sort(byOrder);
      delete sn.meta; return sn;
    }).sort(byOrder);
    delete cn.meta; classes.push(cn);
  }
  classes.sort(byOrder);
  return { generated: new Date().toISOString(), classes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const idx = buildIndex();
  writeFileSync(join(ROOT, 'content-index.json'), JSON.stringify(idx, null, 1));
  const n = idx.classes.reduce((a, c) => a + c.subjects.reduce((b, s) => b + s.chapters.reduce((d, h) => d + h.lessons.length, 0), 0), 0);
  console.log(`content-index.json: ${idx.classes.length} classes, ${n} lessons`);
}
