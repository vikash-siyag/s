// Glue: background + canvas overlay on a stage, bound to a Board. Text boxes, images, export.
import { Renderer, FONT } from './renderer.js';
import { Input } from './input.js';
import { bgCss, pageCanvas, pdfBytes, loadImages, download } from './export.js';
import { LOGICAL_W } from './engine.js';

export const STYLE_KEY = 'sb:style';
const FS = { 3: 30, 6: 46, 12: 76 };
export class Annotator {
  constructor(stage, board, name = 'lesson') {
    this.board = board; this.stage = stage; this.name = name; this.editing = null;
    this.bgEl = document.createElement('div'); this.bgEl.className = 'pagebg';
    this.canvas = document.createElement('canvas'); this.canvas.className = 'ink'; this.canvas.setAttribute('aria-label', 'Drawing layer');
    stage.append(this.bgEl, this.canvas);
    this.renderer = new Renderer(this.canvas, board);
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(STYLE_KEY)) || {}; } catch {}
    this.style = { color: '#e53935', size: 4, shape: 'rect', dash: 0, ...saved, tool: 'hand' };
    this.input = new Input(this);
    this.ro = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); this.renderer.resize(r.width, r.height); this.paintBg(); });
    this.ro.observe(stage);
    this.offBoard = board.subscribe(() => { this.paintBg(); this.onChange?.(); });
    this.onPaste = (e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f && !this.editing) { e.preventDefault(); this.insertImage(f); }
    };
    addEventListener('paste', this.onPaste);
    this.apply(); this.paintBg();
  }
  get aspect() { return this.renderer.logicalH / LOGICAL_W; }
  paintBg() { this.bgEl.style.background = bgCss(this.board.page.bg, this.renderer.scale); }
  set(patch) {
    Object.assign(this.style, patch); this.apply();
    try { const { color, size, shape, dash } = this.style; localStorage.setItem(STYLE_KEY, JSON.stringify({ color, size, shape, dash })); } catch {}
  }
  apply() { const draw = this.style.tool !== 'hand'; this.canvas.style.pointerEvents = draw ? 'auto' : 'none'; this.canvas.dataset.tool = this.style.tool; this.onChange?.(); }

  // ---- text & sticky notes (Hindi + English typing via the native keyboard) ----
  beginText(x, y, sticky) {
    this.commitText();
    const k = this.renderer.scale, fs = FS[this.style.size] || 46, ta = document.createElement('textarea');
    ta.className = 'tbox' + (sticky ? ' sticky' : ''); ta.setAttribute('aria-label', sticky ? 'Sticky note text' : 'Text box'); ta.rows = 1;
    Object.assign(ta.style, { left: x * k + 'px', top: y * k + 'px', fontSize: fs * k + 'px', color: sticky ? '#111' : this.style.color, lineHeight: '1.3' });
    if (sticky) Object.assign(ta.style, { width: 320 * k + 'px', minHeight: 200 * k + 'px', padding: 20 * k + 'px' });
    this.stage.append(ta); ta.focus();
    this.editing = { ta, x, y, sticky, fs, color: this.style.color };
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; if (!sticky) { ta.style.width = 'auto'; ta.style.width = Math.max(ta.scrollWidth + 8, 60) + 'px'; } });
    ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { ta.value = ''; this.commitText(); } });
    ta.addEventListener('blur', () => this.commitText());
  }
  commitText() {
    const e = this.editing; if (!e) return; this.editing = null;
    const text = e.ta.value.replace(/\s+$/, ''); e.ta.remove(); if (!text.trim()) return;
    const cx = document.createElement('canvas').getContext('2d'); cx.font = `${e.fs}px ${FONT}`;
    const lines = text.split('\n'), tw = Math.max(...lines.map((l) => cx.measureText(l).width)), th = lines.length * e.fs * 1.3;
    const item = e.sticky ? { tool: 'sticky', x: e.x, y: e.y, text, fs: e.fs, color: '#111', w: Math.max(320, tw + 40), h: Math.max(200, th + 40) }
      : { tool: 'text', x: e.x, y: e.y, text, fs: e.fs, color: e.color, w: tw, h: th };
    this.board.addStroke(item);
  }

  // ---- images (paste or file picker), downscaled to keep saved boards small ----
  insertImage(file) {
    return new Promise((res) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const m = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * m); c.height = Math.round(im.height * m); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const src = file.type === 'image/png' && c.width * c.height < 400000 ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
        const lw = Math.min(900, c.width), lh = lw * c.height / c.width, H = this.renderer.logicalH;
        this.board.addStroke({ tool: 'image', src, x: (LOGICAL_W - lw) / 2, y: Math.max(20, (H - lh) / 2), w: lw, h: lh });
        URL.revokeObjectURL(url); res();
      };
      im.onerror = () => { URL.revokeObjectURL(url); res(); }; im.src = url;
    });
  }

  // ---- export ----
  get size() { return [LOGICAL_W, Math.round(LOGICAL_W * this.aspect)]; }
  async exportPNG() {
    await loadImages([this.board.page]); const [W, H] = this.size;
    pageCanvas(this.board.page, W, H).toBlob((b) => download(`${this.name}-page-${this.board.cur + 1}.png`, b), 'image/png');
  }
  async exportPDF() { const [W, H] = this.size; download(`${this.name}-annotated.pdf`, await pdfBytes(this.board.pages, W, H), 'application/pdf'); }
  exportJSON() { download(`${this.name}-annotations.json`, JSON.stringify(this.board.toJSON()), 'application/json'); }
  async importJSON(file) { this.board.load(JSON.parse(await file.text())); }
  thumb(page, w = 192) { const [W, H] = this.size; return pageCanvas(page, W, H, () => this.onChange?.(), w); }

  destroy() { this.commitText(); removeEventListener('paste', this.onPaste); this.offBoard(); this.ro.disconnect(); this.renderer.destroy(); this.canvas.remove(); this.bgEl.remove(); }
}
