// Minimal PDF writer: one full-page JPEG per page. No dependencies.
export function makePdf(pages /* [{jpeg:Uint8Array, w, h}] */, widthPt = 842) {
  const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
  const push = (b) => { if (typeof b === 'string') b = enc.encode(b); chunks.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('endobj\n'); };
  push('%PDF-1.4\n');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>\n'));
  obj(2, () => push(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>\n`));
  pages.forEach((p, i) => {
    const b = 3 + i * 3, H = +(widthPt * p.h / p.w).toFixed(2);
    obj(b, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${H}] /Resources << /XObject << /Im0 ${b + 1} 0 R >> >> /Contents ${b + 2} 0 R >>\n`));
    obj(b + 1, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); push(p.jpeg); push('\nendstream\n'); });
    const c = `q ${widthPt} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(b + 2, () => push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream\n`));
  });
  const n = 3 + pages.length * 3, xref = len;
  push(`xref\n0 ${n}\n0000000000 65535 f \n`);
  for (let i = 1; i < n; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
