// Content index helpers.
export async function loadIndex() {
  const r = await fetch('content-index.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('content-index.json not found. Run: npm run index');
  return r.json();
}
/** Resolve path segments to nodes. */
export function resolve(index, [c, s, h, l]) {
  const cls = index.classes.find((x) => x.id === c);
  const sub = cls?.subjects.find((x) => x.id === s);
  const ch = sub?.chapters.find((x) => x.id === h);
  const lesson = ch?.lessons.find((x) => x.id === l);
  return { cls, sub, ch, lesson };
}
export const lessonUrl = (c, s, h, l) => `content/${c}/${s}/${h}/${l.file}`;
export const countLessons = (n) => n.lessons ? n.lessons.length : (n.chapters || n.subjects || []).reduce((a, x) => a + countLessons(x), 0);
/** Flat, ordered list of every lesson path: for "continue" and drawer. */
export function allLessons(index) {
  const out = [];
  for (const c of index.classes) for (const s of c.subjects) for (const h of s.chapters) for (const l of h.lessons) out.push({ path: [c.id, s.id, h.id, l.id], c, s, h, l });
  return out;
}
const RK = 'sb:recent';
export const getRecent = () => { try { return JSON.parse(localStorage.getItem(RK)) || []; } catch { return []; } };
export function remember(path) {
  const key = path.join('/'); const r = [key, ...getRecent().filter((x) => x !== key)].slice(0, 8);
  try { localStorage.setItem(RK, JSON.stringify(r)); localStorage.setItem('sb:last', key); } catch {}
}
export const getLast = () => { try { return localStorage.getItem('sb:last'); } catch { return null; } };
