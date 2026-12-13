// Pure whiteboard model (no DOM). Vector strokes + unlimited undo/redo.
// Coordinates are "logical units": a board is LOGICAL_W wide whatever the screen size.
import { shapePoints } from './shapes.js';
export const LOGICAL_W = 1920;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const newPage = () => ({ id: uid(), bg: 'transparent', strokes: [] });

export class Board {
  constructor(data) {
    this.pages = [newPage()]; this.cur = 0;
    this.undoStack = []; this.redoStack = []; this.subs = new Set();
    if (data) this.load(data);
  }
  get page() { return this.pages[this.cur]; }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  emit(ev) { this.subs.forEach((f) => f(ev)); }
  _page(id) { return this.pages.find((p) => p.id === id); }

  _do(op) {
    const p = op.page && this._page(op.page);
    switch (op.t) {
      case 'add': p.strokes.push(op.stroke); break;
      case 'del': { const ids = new Set(op.items.map((i) => i.s.id)); p.strokes = p.strokes.filter((s) => !ids.has(s.id)); break; }
      case 'clear': p.strokes = []; break;
      case 'bg': p.bg = op.to; break;
      case 'addpage': this.pages.splice(op.index, 0, op.pageObj); this.cur = op.index; break;
      case 'delpage': this.pages.splice(op.index, 1); this.cur = Math.min(op.index, this.pages.length - 1); break;
      case 'movepage': { const [m] = this.pages.splice(op.from, 1); this.pages.splice(op.to, 0, m); this.cur = op.to; break; }
    }
    if (p) this.cur = this._idx(op.page);
  }
  _undo(op) {
    const p = op.page && this._page(op.page);
    switch (op.t) {
      case 'add': p.strokes = p.strokes.filter((s) => s.id !== op.stroke.id); break;
      case 'del': for (const { i, s } of op.items) p.strokes.splice(i, 0, s); break; // ascending indexes
      case 'clear': p.strokes = op.strokes.slice(); break;
      case 'bg': p.bg = op.from; break;
      case 'addpage': this.pages.splice(op.index, 1); this.cur = Math.max(0, Math.min(op.index, this.pages.length - 1)); break;
      case 'delpage': this.pages.splice(op.index, 0, op.pageObj); this.cur = op.index; break;
      case 'movepage': { const [m] = this.pages.splice(op.to, 1); this.pages.splice(op.from, 0, m); this.cur = op.from; break; }
    }
    if (p) this.cur = this._idx(op.page);
  }
  _idx(id) { return this.pages.findIndex((p) => p.id === id); }
  _commit(op) {
    this._do(op); this.undoStack.push(op); this.redoStack = [];
    this.emit({ type: op.t, op });
  }

  addStroke(s) { s.id = s.id || uid(); this._commit({ t: 'add', page: this.page.id, stroke: s }); return s; }
  removeStrokes(ids) {
    ids = new Set(ids);
    const items = [];
    this.page.strokes.forEach((s, i) => { if (ids.has(s.id)) items.push({ i, s }); });
    if (!items.length) return false;
    this._commit({ t: 'del', page: this.page.id, items }); return true;
  }
  clear() {
    if (!this.page.strokes.length) return false;
    this._commit({ t: 'clear', page: this.page.id, strokes: this.page.strokes.slice() }); return true;
  }
  // ---- pages (all undoable) ----
  setPage(i) { if (i < 0 || i >= this.pages.length || i === this.cur) return false; this.cur = i; this.emit({ type: 'page' }); return true; }
  addPage(bg = 'white') { this._commit({ t: 'addpage', index: this.cur + 1, pageObj: { ...newPage(), bg } }); return this.page; }
  duplicatePage() {
    const c = JSON.parse(JSON.stringify(this.page)); c.id = uid(); c.strokes.forEach((s) => { s.id = uid(); });
    this._commit({ t: 'addpage', index: this.cur + 1, pageObj: c }); return c;
  }
  deletePage() { if (this.pages.length < 2) return false; this._commit({ t: 'delpage', index: this.cur, pageObj: this.page }); return true; }
  movePage(dir) { const to = this.cur + dir; if (to < 0 || to >= this.pages.length) return false; this._commit({ t: 'movepage', from: this.cur, to }); return true; }
  setBg(bg) { if (this.page.bg === bg) return false; this._commit({ t: 'bg', page: this.page.id, from: this.page.bg, to: bg }); return true; }

  undo() { const op = this.undoStack.pop(); if (!op) return false; this._undo(op); this.redoStack.push(op); this.emit({ type: 'undo', op }); return true; }
  redo() { const op = this.redoStack.pop(); if (!op) return false; this._do(op); this.undoStack.push(op); this.emit({ type: 'redo', op }); return true; }

  toJSON() { return { v: 1, cur: this.cur, pages: this.pages }; }
  load(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.pages) || !d.pages.length) throw new Error('Bad board data');
    this.pages = d.pages.map((p) => ({ id: p.id || uid(), bg: p.bg || 'transparent', strokes: p.strokes || [] }));
    this.cur = Math.min(d.cur || 0, this.pages.length - 1);
    this.undoStack = []; this.redoStack = []; this.emit({ type: 'reset' });
  }
}

const BOX = new Set(['text', 'sticky', 'image']);
/** Does the point (x,y), with radius r, touch item s? Used by the stroke eraser. */
export function hitStroke(s, x, y, r) {
  if (s.tool === 'eraser') return false;
  if (BOX.has(s.tool)) return x >= s.x - r && x <= s.x + s.w + r && y >= s.y - r && y <= s.y + s.h + r;
  const rr = r + (s.size || 4) / 2, p = s.tool === 'shape' ? shapePoints(s) : s.pts;
  if (p.length === 1) return Math.hypot(p[0][0] - x, p[0][1] - y) <= rr;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    if (Math.hypot(ax + t * dx - x, ay + t * dy - y) <= rr) return true;
  }
  return false;
}
