// Floating, draggable, dockable, collapsible toolbar. Buttons are >= 56px. Popovers: shapes, pages, more.
import { toggleFullscreen, setFocus, isFocus, canFullscreen } from './shell.js';
import { BACKGROUNDS } from '../whiteboard/export.js';
const KEY = 'sb:toolbar';
const COLORS = ['#111111', '#e53935', '#1e88e5', '#2e7d32', '#f9a825', '#ffffff'];
const SIZES = [['S', 3], ['M', 6], ['L', 12]];
const TOOLS = [['hand', '✋', 'Interact with lesson', 'पाठ चलाएँ'], ['pen', '✏️', 'Pen (hold still to snap to a shape)', 'पेन'], ['highlighter', '🖍️', 'Highlighter', 'हाइलाइटर'],
  ['eraser', '🧽', 'Eraser (pixel)', 'रबर'], ['strokeeraser', '⌫', 'Eraser (whole object)', 'पूरा मिटाएँ']];
const SHAPES = [['line', '╱', 'Line'], ['arrow', '➜', 'Arrow'], ['rect', '▭', 'Rectangle'], ['ellipse', '◯', 'Circle / ellipse'], ['triangle', '△', 'Triangle']];
const BGN = { transparent: ['Lesson', 'पाठ'], white: ['White', 'सफ़ेद'], black: ['Black', 'काला'], green: ['Chalkboard', 'हरा'], graph: ['Graph', 'ग्राफ'], lined: ['Lined', 'रेखित'], dots: ['Dots', 'बिंदु'] };
const DASHES = ['─', '┄', '┈'];

const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k === 'class' ? n.className = v : n.setAttribute(k, v); n.append(...kids); return n; };
const btn = (label, text, cls, fn) => { const b = el('button', { type: 'button', class: 'tb-btn ' + cls, 'aria-label': label, title: label }, text); b.addEventListener('click', fn); return b; };
const wbtn = (label, text, fn, extra = '') => { const b = el('button', { type: 'button', class: 'btn ' + extra, 'aria-label': label }, text); b.addEventListener('click', fn); return b; };

export function mountToolbar(a) {
  let st = { dock: 'bottom', x: 40, y: 120, collapsed: false };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY))); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };

  const handle = el('button', { type: 'button', class: 'tb-btn tb-handle', 'aria-label': 'Toolbar: drag to move, tap to collapse', title: 'Drag / tap' }, '⠿');
  const body = el('div', { class: 'tb-body' });
  const bar = el('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Whiteboard tools' }, handle, body);
  const pop = el('div', { class: 'pop', hidden: '' }); let popId = null;

  const toolBtns = TOOLS.map(([id, icon, en, hi]) => { const b = btn(`${en} / ${hi}`, icon, 'tool', () => a.set({ tool: id })); b.dataset.tool = id; return b; });
  const shapeBtn = btn('Shapes', '▭', 'tool', () => { a.set({ tool: 'shape' }); openPop('shapes'); }); shapeBtn.dataset.tool = 'shape';
  const textBtn = btn('Text box / टेक्स्ट', '🔤', 'tool', () => a.set({ tool: 'text' })); textBtn.dataset.tool = 'text';
  const stickyBtn = btn('Sticky note / नोट', '🗒️', 'tool', () => a.set({ tool: 'sticky' })); stickyBtn.dataset.tool = 'sticky';
  const file = el('input', { type: 'file', accept: 'image/*', hidden: '', 'aria-hidden': 'true' });
  file.addEventListener('change', () => { if (file.files[0]) a.insertImage(file.files[0]); file.value = ''; });
  const imgBtn = btn('Insert image / चित्र', '🖼️', 'act', () => file.click());
  const colorBtns = COLORS.map((c) => { const b = btn('Colour ' + c, '', 'swatch', () => a.set({ color: c, tool: ['hand', 'eraser', 'strokeeraser'].includes(a.style.tool) ? 'pen' : a.style.tool })); b.style.background = c; b.dataset.color = c; return b; });
  const custom = el('input', { type: 'color', class: 'tb-btn swatch custom', 'aria-label': 'Custom colour', title: 'Custom colour', value: '#8e24aa' });
  custom.addEventListener('input', () => a.set({ color: custom.value, tool: ['hand', 'eraser', 'strokeeraser'].includes(a.style.tool) ? 'pen' : a.style.tool }));
  const sizeBtns = SIZES.map(([t, n]) => { const b = btn('Thickness ' + t, t, 'size', () => a.set({ size: n })); b.dataset.size = n; return b; });
  const dashBtn = btn('Line style: solid / dashed / dotted', DASHES[0], 'act', () => a.set({ dash: (a.style.dash + 1) % 3 }));
  const undo = btn('Undo', '↶', 'act', () => a.board.undo()), redo = btn('Redo', '↷', 'act', () => a.board.redo());
  const clear = btn('Clear page (can be undone)', '🗑️', 'act', () => a.board.clear());
  const pagesBtn = btn('Pages / पृष्ठ', '', 'act pages', () => openPop('pages'));
  const moreBtn = btn('Background and export / और', '⋯', 'act', () => openPop('more'));
  const fs = canFullscreen() ? btn('Full screen', '⛶', 'act', toggleFullscreen) : null;
  const focus = btn('Focus mode', '🎯', 'act', () => setFocus(!isFocus()));
  const sep = () => el('span', { class: 'tb-sep', 'aria-hidden': 'true' });
  body.append(...toolBtns, shapeBtn, textBtn, stickyBtn, imgBtn, file, sep(), ...colorBtns, custom, sep(), ...sizeBtns, dashBtn, sep(), undo, redo, clear, sep(), pagesBtn, moreBtn, ...(fs ? [fs] : []), focus);

  // ---- popovers ----
  function openPop(id) { popId = popId === id ? null : id; renderPop(); }
  function renderPop() {
    pop.hidden = !popId; pop.replaceChildren(); if (!popId) return;
    pop.dataset.kind = popId;
    if (popId === 'shapes') SHAPES.forEach(([k, ic, n]) => { const b = wbtn(n, ic + ' ' + n, () => { a.set({ shape: k, tool: 'shape' }); popId = null; renderPop(); }); b.setAttribute('aria-pressed', a.style.shape === k); pop.append(b); });
    if (popId === 'pages') {
      const strip = el('div', { class: 'thumbs' });
      a.board.pages.forEach((p, i) => { const c = a.thumb(p), b = el('button', { type: 'button', class: 'thumb', 'aria-label': `Page ${i + 1}`, 'aria-pressed': i === a.board.cur }, c, el('span', {}, String(i + 1))); b.addEventListener('click', () => a.board.setPage(i)); strip.append(b); });
      const acts = el('div', { class: 'row' },
        wbtn('Add page', '＋ Page', () => a.board.addPage()), wbtn('Duplicate page', '⧉ Copy', () => a.board.duplicatePage()),
        wbtn('Move page left', '◀', () => a.board.movePage(-1)), wbtn('Move page right', '▶', () => a.board.movePage(1)),
        wbtn('Delete page', '🗑 Delete', () => { if (a.board.pages.length > 1 && confirm('Delete this page? (Undo can bring it back)')) a.board.deletePage(); }));
      pop.append(strip, acts);
    }
    if (popId === 'more') {
      const bg = el('div', { class: 'row' }); BACKGROUNDS.forEach((k) => { const b = wbtn(BGN[k].join(' / '), BGN[k][0], () => a.board.setBg(k)); b.setAttribute('aria-pressed', a.board.page.bg === k); bg.append(b); });
      const imp = el('input', { type: 'file', accept: 'application/json', hidden: '', 'aria-hidden': 'true' }); imp.addEventListener('change', async () => { if (imp.files[0]) { try { await a.importJSON(imp.files[0]); } catch { alert('Not a valid annotations file'); } } });
      const ex = el('div', { class: 'row' }, wbtn('Save page as PNG', '🖼 PNG (this page)', () => a.exportPNG()), wbtn('Share to students as PDF', '📄 PDF for students', () => a.exportPDF()),
        wbtn('Download annotations JSON', '💾 JSON backup', () => a.exportJSON()), wbtn('Import annotations JSON', '📂 Import JSON', () => imp.click()), imp);
      pop.append(el('h3', {}, 'Page background · पृष्ठभूमि'), bg, el('h3', {}, 'Export · निर्यात'), ex);
      pop.append(el('p', { class: 'note' }, 'Exports include your writing on the page background. The lesson underneath cannot be captured; use a white/graph page for handouts.'));
    }
    placePop();
  }
  function placePop() {
    if (pop.hidden) return; const r = bar.getBoundingClientRect(); Object.assign(pop.style, { left: '', right: '', top: '', bottom: '' });
    if (st.dock === 'left') { pop.style.left = r.right + 10 + 'px'; pop.style.top = r.top + 'px'; }
    else if (st.dock === 'right') { pop.style.right = innerWidth - r.left + 10 + 'px'; pop.style.top = r.top + 'px'; }
    else { pop.style.left = Math.max(8, Math.min(innerWidth - 700, r.left)) + 'px'; if (r.top > innerHeight / 2) pop.style.bottom = innerHeight - r.top + 10 + 'px'; else pop.style.top = r.bottom + 10 + 'px'; }
  }

  const refresh = () => {
    const t = a.style.tool;
    [...toolBtns, shapeBtn, textBtn, stickyBtn].forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === t));
    shapeBtn.textContent = (SHAPES.find((s) => s[0] === a.style.shape) || SHAPES[2])[1];
    colorBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.color === a.style.color));
    sizeBtns.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.size === a.style.size));
    dashBtn.textContent = DASHES[a.style.dash || 0]; undo.disabled = !a.board.canUndo; redo.disabled = !a.board.canRedo;
    pagesBtn.textContent = `📄 ${a.board.cur + 1}/${a.board.pages.length}`;
    if (popId === 'pages' || popId === 'more') renderPop();
  };
  a.onChange = refresh; refresh();

  const layout = () => {
    bar.className = `toolbar dock-${st.dock}${st.collapsed ? ' collapsed' : ''}`;
    bar.style.left = bar.style.top = ''; if (st.dock === 'float') { bar.style.left = st.x + 'px'; bar.style.top = st.y + 'px'; }
    if (st.collapsed) { popId = null; renderPop(); } else placePop();
  };
  const onFocus = () => { if (isFocus()) { st.collapsed = true; layout(); } };
  window.addEventListener('sb:focus', onFocus);

  let drag = null;
  handle.addEventListener('pointerdown', (e) => {
    const r = bar.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
    drag.moved = true; st.dock = 'float';
    st.x = Math.max(0, Math.min(innerWidth - 60, e.clientX - drag.dx)); st.y = Math.max(0, Math.min(innerHeight - 60, e.clientY - drag.dy)); layout();
  });
  handle.addEventListener('pointerup', (e) => {
    if (!drag) return;
    if (!drag.moved) st.collapsed = !st.collapsed;
    else { const m = 90; if (e.clientY > innerHeight - m) st.dock = 'bottom'; else if (e.clientX < m) st.dock = 'left'; else if (e.clientX > innerWidth - m) st.dock = 'right'; }
    drag = null; layout(); save();
  });
  layout(); document.body.append(bar, pop);
  return () => { window.removeEventListener('sb:focus', onFocus); bar.remove(); pop.remove(); };
}
