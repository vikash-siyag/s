// Per-lesson annotation storage in IndexedDB (vector JSON). Fails soft if unavailable.
let dbp;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('no idb'));
  const r = indexedDB.open('smartboard-classroom', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('boards');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const q = fn(db.transaction('boards', mode).objectStore('boards')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
export const loadBoard = (key) => tx('readonly', (s) => s.get(key)).catch(() => null);
export const saveBoard = (key, data) => tx('readwrite', (s) => s.put(data, key)).catch(() => null);
export function autosave(board, key, delay = 700) {
  let t = 0;
  const flush = () => { clearTimeout(t); t = 0; return saveBoard(key, board.toJSON()); };
  const off = board.subscribe((ev) => { if (ev.type === 'reset' || ev.type === 'page') { if (ev.type === 'page') { clearTimeout(t); t = setTimeout(flush, delay); } return; } clearTimeout(t); t = setTimeout(flush, delay); });
  const onHide = () => { if (t) flush(); };
  addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide);
  return () => { off(); removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); if (t) flush(); };
}
