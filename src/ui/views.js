// Home / browse views, breadcrumbs, drawer tree.
import { href } from '../router.js';
import { resolve, countLessons, getRecent, getLast } from '../content/index.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tile = (n, link, meta) => `<a class="tile" href="${link}"><span class="ic" aria-hidden="true">${esc(n.icon || '📘')}</span><span class="t">${esc(n.title_en)}</span><span class="h">${esc(n.title_hi)}</span><span class="m">${esc(meta)}</span></a>`;

export function crumbs(index, path) {
  const { cls, sub, ch, lesson } = resolve(index, path);
  const parts = [['🏠 Home', href()]];
  if (cls) parts.push([cls.title_en, href(cls.id)]);
  if (sub) parts.push([sub.title_en, href(cls.id, sub.id)]);
  if (ch) parts.push([ch.title_en, href(cls.id, sub.id, ch.id)]);
  if (lesson) parts.push([lesson.title_en, null]);
  return parts.map(([t, l], i) => (l ? `<a href="${l}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`) + (i < parts.length - 1 ? '<span class="sep">›</span>' : '')).join('');
}

export function renderBrowse(root, index, path) {
  const { cls, sub, ch } = resolve(index, path);
  let title, items = '', empty = 'Nothing here yet.', extra = '';
  if (!path.length) {
    title = 'Smartboard Classroom · स्मार्टबोर्ड कक्षा';
    items = index.classes.map((c) => tile(c, href(c.id), `${countLessons(c)} lessons`)).join('');
    const last = getLast(), recents = getRecent().filter((r) => r.split('/').length === 4);
    if (last) extra += `<div class="row"><a class="btn primary" href="#/${last.split('/').map(encodeURIComponent).join('/')}">▶ Continue where I stopped · जहाँ रुके थे</a></div>`;
    if (recents.length) extra += `<h2>Recently opened</h2><div class="tiles">${recents.map((r) => { const rs = resolve(index, r.split('/')); return rs.lesson ? tile({ icon: '🕘', title_en: rs.lesson.title_en, title_hi: rs.lesson.title_hi }, '#/' + r, `${rs.ch.title_en}`) : ''; }).join('')}</div>`;
  } else if (!cls) title = 'Not found';
  else if (!sub) { title = cls.title_en + ' · ' + cls.title_hi; items = cls.subjects.map((s) => tile(s, href(cls.id, s.id), `${s.chapters.length} chapters`)).join(''); }
  else if (!ch) { title = sub.title_en + ' · ' + sub.title_hi; items = sub.chapters.map((c) => tile(c, href(cls.id, sub.id, c.id), `${c.lessons.length} lessons`)).join(''); }
  else {
    title = ch.title_en + ' · ' + ch.title_hi; empty = 'No lessons yet. Add files to this chapter folder and push.';
    items = ch.lessons.map((l, i) => tile({ icon: { html: '🖥️', md: '📝', pdf: '📄' }[l.type] || '▶️', title_en: `${i + 1}. ${l.title_en}`, title_hi: l.title_hi }, href(cls.id, sub.id, ch.id, l.id), [l.type.toUpperCase(), l.duration && l.duration + ' min'].filter(Boolean).join(' · '))).join('');
    if (ch.lessons.length) extra = `<div class="row"><a class="btn primary" href="${href(cls.id, sub.id, ch.id, ch.lessons[0].id)}">▶ Start chapter · शुरू करें</a></div>`;
  }
  root.className = ''; root.innerHTML = `<div class="page"><h1>${esc(title)}</h1>${extra}${items ? `<div class="tiles">${items}</div>` : `<div class="empty">${esc(empty)}</div>`}</div>`;
}

export function renderDrawer(el, index, current) {
  const cur = current.join('/');
  el.innerHTML = index.classes.map((c) => `<details ${current[0] === c.id ? 'open' : ''}><summary>${esc(c.icon)} ${esc(c.title_en)}</summary>${c.subjects.map((s) => `<details ${current[1] === s.id ? 'open' : ''}><summary>${esc(s.icon)} ${esc(s.title_en)}</summary>${s.chapters.map((ch) => `<details ${current[2] === ch.id ? 'open' : ''}><summary>${esc(ch.icon)} ${esc(ch.title_en)}</summary>${ch.lessons.map((l) => `<a href="${href(c.id, s.id, ch.id, l.id)}" ${cur === [c.id, s.id, ch.id, l.id].join('/') ? 'aria-current="page"' : ''}>${esc(l.title_en)}</a>`).join('') || '<a aria-disabled="true">(no lessons yet)</a>'}</details>`).join('')}</details>`).join('')}</details>`).join('');
}
