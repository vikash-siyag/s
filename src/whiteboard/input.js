// Pointer-event input: pen priority, palm rejection, coalesced events, stroke/pixel eraser.
import { hitStroke } from './engine.js';
import { recognize } from './shapes.js';

export class Input {
  /** a = Annotator: { canvas, board, renderer, style:{tool,color,size} } */
  constructor(a) {
    this.a = a; this.cur = null; this.pid = null; this.touches = new Set(); this.lastPen = -Infinity; this.hits = new Set();
    const c = a.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, (e) => this.up(e, t !== 'pointerup'));
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  pt(e) {
    const r = this.a.canvas.getBoundingClientRect(), k = this.a.renderer.scale;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k, e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5];
  }
  down(e) {
    if (e.pointerType === 'pen') this.lastPen = performance.now();
    if (e.pointerType === 'touch') {
      this.touches.add(e.pointerId);
      if (performance.now() - this.lastPen < 10000) return;      // pen in use: ignore touch (palm)
      if (Math.max(e.width, e.height) > 40) return;                // big contact = palm
      if (this.touches.size > 1) { this.cancel(); return; }        // two fingers: not drawing
    }
    if (this.cur || e.button > 0 && e.pointerType === 'mouse') return;
    e.preventDefault(); this.a.canvas.setPointerCapture(e.pointerId); this.pid = e.pointerId;
    let { tool, color, size } = this.a.style;
    if (e.pointerType === 'pen' && (e.buttons & 32)) tool = 'eraser'; // pen's eraser end
    this.tool = tool;
    if (this.a.editing) { this.a.commitText(); this.pid = null; return; }
    if (tool === 'text' || tool === 'sticky') { const [x, y] = this.pt(e); this.pid = null; this.a.beginText(x, y, tool === 'sticky'); return; }
    if (tool === 'shape') {
      const p = this.pt(e); this.cur = { tool: 'shape', kind: this.a.style.shape, color, size, dash: this.a.style.dash, pts: [p, p] };
      this.a.renderer.setLive(this.cur); return;
    }
    if (tool === 'strokeeraser') { this.hits = new Set(); this.erase(this.pt(e)); return; }
    this.cur = { tool, color, size, dash: tool === 'pen' ? this.a.style.dash : 0, pts: [this.pt(e)], pr: tool === 'pen' && e.pointerType === 'pen' };
    this.armHold();
    this.a.renderer.setLive(this.cur);
  }
  move(e) {
    if (e.pointerId !== this.pid) return;
    if (this.locked) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = this.pt(ev);
      if (this.tool === 'strokeeraser') this.erase(p);
      else if (this.tool === 'shape' && this.cur) this.cur.pts[1] = p;
      else if (this.cur) { const l = this.cur.pts[this.cur.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.8) this.cur.pts.push(p); }
    }
    if (this.cur) { this.a.renderer.request(); if (this.tool === 'pen') this.armHold(); }
  }
  /** Hold the pen still for 0.6 s at the end of a stroke: snap it to a clean shape. */
  armHold() {
    clearTimeout(this.holdT);
    this.holdT = setTimeout(() => {
      if (!this.cur || this.tool !== 'pen') return;
      const r = recognize(this.cur.pts); if (!r) return;
      const { color, size, dash } = this.cur; this.cur = { tool: 'shape', color, size, dash, ...r }; this.locked = true; this.a.renderer.setLive(this.cur);
    }, 600);
  }
  erase([x, y]) {
    const r = this.a.style.size * 3;
    for (const s of this.a.board.page.strokes) if (!this.hits.has(s.id) && hitStroke(s, x, y, r)) this.hits.add(s.id);
    this.a.renderer.setGhost(new Set(this.hits));
  }
  up(e, cancelled) {
    this.touches.delete(e.pointerId);
    if (e.pointerId !== this.pid) return;
    this.pid = null; clearTimeout(this.holdT); this.locked = false;
    if (cancelled && e.type !== 'lostpointercapture') return this.cancel();
    if (this.tool === 'strokeeraser') { const ids = this.hits; this.hits = new Set(); this.a.renderer.setGhost(new Set()); this.a.board.removeStrokes(ids); }
    else if (this.cur) {
      const s = this.cur; this.cur = null;
      if (s.tool === 'shape' && !s.id && Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]) < 6 && s.kind !== 'poly') this.a.renderer.setLive(null);
      else this.a.board.addStroke(s);
    }
    this.a.onStrokeEnd?.();
  }
  cancel() {
    this.cur = null; this.hits = new Set(); this.pid = null; this.locked = false; clearTimeout(this.holdT);
    this.a.renderer.setLive(null); this.a.renderer.setGhost(new Set());
  }
}
