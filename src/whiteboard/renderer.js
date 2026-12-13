// Two-layer canvas renderer: committed items are cached offscreen, only the live item is redrawn per frame.
import { LOGICAL_W } from './engine.js';
import { shapePoints } from './shapes.js';

export const FONT = '"Noto Sans Devanagari","Segoe UI",system-ui,sans-serif';
const imgs = new Map();
export function getImage(src, cb) {
  let i = imgs.get(src);
  if (!i) { i = new Image(); i._cbs = []; i.onload = () => { i._ok = true; i._cbs.splice(0).forEach((f) => f()); }; i.src = src; imgs.set(src, i); }
  if (i._ok) return i; if (cb) i._cbs.push(cb); return null;
}
const DASH = (w) => [[], [w * 3, w * 2.2], [0.1, w * 2.4]];

export function drawItem(ctx, s, onImg) {
  ctx.save();
  if (s.tool === 'text' || s.tool === 'sticky') {
    const lines = s.text.split('\n'), pad = s.tool === 'sticky' ? 20 : 0;
    if (pad) { ctx.shadowColor = '#0004'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff59d'; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.shadowColor = 'transparent'; }
    ctx.font = `${s.fs}px ${FONT}`; ctx.textBaseline = 'top'; ctx.fillStyle = pad ? '#111' : s.color;
    lines.forEach((ln, i) => ctx.fillText(ln, s.x + pad, s.y + pad + i * s.fs * 1.3));
  } else if (s.tool === 'image') {
    const im = getImage(s.src, onImg); if (im) ctx.drawImage(im, s.x, s.y, s.w, s.h);
  } else drawStroke(ctx, s);
  ctx.restore();
}

export function drawStroke(ctx, s) {
  const p = s.tool === 'shape' ? shapePoints(s) : s.pts; if (!p.length) return;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  let w = s.size, alpha = 1;
  if (s.tool === 'highlighter') { w = s.size * 4; alpha = 0.38; ctx.lineCap = 'butt'; }
  if (s.tool === 'eraser') { w = s.size * 4; ctx.globalCompositeOperation = 'destination-out'; }
  ctx.globalAlpha = alpha; ctx.strokeStyle = ctx.fillStyle = s.color; ctx.lineWidth = w;
  if (s.dash) ctx.setLineDash(DASH(w)[s.dash]);
  if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], w / 2, 0, 6.2832); ctx.fill(); }
  else if (s.pr && !s.dash) { // pressure-sensitive pen: per-segment width
    for (let i = 1; i < p.length; i++) {
      ctx.lineWidth = w * (0.35 + 1.1 * ((p[i - 1][2] + p[i][2]) / 2));
      ctx.beginPath(); ctx.moveTo(p[i - 1][0], p[i - 1][1]); ctx.lineTo(p[i][0], p[i][1]); ctx.stroke();
    }
  } else if (s.tool === 'shape') {
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.stroke();
  } else { // smoothed path through midpoints
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
  }
  ctx.restore();
}

export class Renderer {
  constructor(canvas, board) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.cache = document.createElement('canvas'); this.cctx = this.cache.getContext('2d');
    this.board = board; this.live = null; this.ghost = new Set(); this.dirty = true; this.raf = 0; this.scale = 1; this.dpr = 1;
    this.onImg = () => { this.dirty = true; this.request(); };
    this.off = board.subscribe((ev) => {
      if (ev.type === 'add' && ev.op.page === board.page.id && !this.ghost.size) { this._tx(this.cctx); drawItem(this.cctx, ev.op.stroke, this.onImg); }
      else this.dirty = true;
      this.live = null; this.ghost.clear(); this.request();
    });
  }
  get logicalH() { return this.canvas.height / this.dpr / this.scale; }
  resize(w, h) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3); this.scale = w / LOGICAL_W;
    for (const c of [this.canvas, this.cache]) { c.width = Math.round(w * this.dpr); c.height = Math.round(h * this.dpr); }
    this.dirty = true; this.request();
  }
  _tx(ctx) { const k = this.dpr * this.scale; ctx.setTransform(k, 0, 0, k, 0, 0); }
  setLive(s) { this.live = s; this.request(); }
  setGhost(ids) { this.ghost = ids; this.dirty = true; this.request(); }
  request() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  draw() {
    if (this.dirty) {
      this.cctx.setTransform(1, 0, 0, 1, 0, 0); this.cctx.clearRect(0, 0, this.cache.width, this.cache.height);
      this._tx(this.cctx);
      for (const s of this.board.page.strokes) if (!this.ghost.has(s.id)) drawItem(this.cctx, s, this.onImg);
      this.dirty = false;
    }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.cache, 0, 0);
    if (this.live) { this._tx(this.ctx); drawItem(this.ctx, this.live, this.onImg); }
  }
  destroy() { this.off(); cancelAnimationFrame(this.raf); }
}
