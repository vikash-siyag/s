// Page backgrounds, rasterising pages (PNG / thumbnails / PDF) and downloads.
import { drawItem, getImage } from './renderer.js';
import { makePdf } from './pdf.js';

export const BACKGROUNDS = ['transparent', 'white', 'black', 'green', 'graph', 'lined', 'dots'];
const FILL = { transparent: '#ffffff', white: '#ffffff', black: '#15171c', green: '#2d5a45', graph: '#ffffff', lined: '#ffffff', dots: '#ffffff' };
/** CSS for the live background layer (scale = css px per logical unit). */
export function bgCss(bg, k) {
  const g = 40 * k, line = (c, a) => `linear-gradient(${a} ,#0000 calc(100% - 1px), ${c} 0)`;
  switch (bg) {
    case 'transparent': return 'none';
    case 'graph': return `${line('#b9cbe8', '0deg')} 0 0/${g}px ${g}px, ${line('#b9cbe8', '90deg')} 0 0/${g}px ${g}px, #fff`;
    case 'lined': return `${line('#a9bfe6', '0deg')} 0 0/100% ${56 * k}px, #fff`;
    case 'dots': return `radial-gradient(#7c8aa6 ${1.6 * k}px, #0000 ${2.2 * k}px) 0 0/${g}px ${g}px, #fff`;
    default: return FILL[bg] || '#fff';
  }
}
export function drawBg(ctx, bg, W, H) {
  ctx.fillStyle = FILL[bg] || '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#b9cbe8'; ctx.lineWidth = 1;
  if (bg === 'graph') { ctx.beginPath(); for (let x = 0; x <= W; x += 40) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); } for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); } ctx.stroke(); }
  if (bg === 'lined') { ctx.strokeStyle = '#a9bfe6'; ctx.beginPath(); for (let y = 56; y <= H; y += 56) { ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); } ctx.stroke(); }
  if (bg === 'dots') { ctx.fillStyle = '#7c8aa6'; for (let x = 0; x <= W; x += 40) for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.3); ctx.fill(); } }
}
/** Rasterise a page at width W (logical aspect H/W). Transparent pages export on white (the lesson itself cannot be captured). */
export function pageCanvas(page, W, H, onImg, outW = W) {
  const k = outW / W, c = document.createElement('canvas'), l = document.createElement('canvas');
  c.width = l.width = Math.round(outW); c.height = l.height = Math.round(H * k);
  const x = c.getContext('2d'), lx = l.getContext('2d');
  x.scale(k, k); drawBg(x, page.bg, W, H);
  lx.scale(k, k); for (const s of page.strokes) drawItem(lx, s, onImg);
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(l, 0, 0);
  return c;
}
export function loadImages(pages) {
  const srcs = new Set(); pages.forEach((p) => p.strokes.forEach((s) => s.tool === 'image' && srcs.add(s.src)));
  return Promise.all([...srcs].map((src) => new Promise((res) => { if (getImage(src, res)) res(); })));
}
export async function pdfBytes(pages, W, H) {
  await loadImages(pages);
  const outW = 1600, out = [];
  for (const p of pages) {
    const c = pageCanvas(p, W, H, null, outW), url = c.toDataURL('image/jpeg', 0.9), bin = atob(url.split(',')[1]);
    out.push({ jpeg: Uint8Array.from(bin, (ch) => ch.charCodeAt(0)), w: c.width, h: c.height });
  }
  return makePdf(out);
}
export function download(name, blobOrBytes, type) {
  const blob = blobOrBytes instanceof Blob ? blobOrBytes : new Blob([blobOrBytes], { type });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
