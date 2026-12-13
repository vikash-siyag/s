// Shape geometry + "hold to snap" recognition. Pure functions, no DOM.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Outline polyline for a shape item {kind, pts}. Closed shapes repeat the first point. */
export function shapePoints(s) {
  const [a, b] = s.pts, [x0, y0] = a, [x1, y1] = b;
  switch (s.kind) {
    case 'line': return [a, b];
    case 'arrow': {
      const ang = Math.atan2(y1 - y0, x1 - x0), h = Math.max(24, s.size * 5);
      const hp = (d) => [x1 - h * Math.cos(ang + d), y1 - h * Math.sin(ang + d)];
      return [a, b, hp(0.45), b, hp(-0.45)];
    }
    case 'rect': return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
    case 'triangle': return [[x0, y1], [(x0 + x1) / 2, y0], [x1, y1], [x0, y1]];
    case 'ellipse': {
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2, out = [];
      for (let i = 0; i <= 72; i++) { const t = (i / 72) * 2 * Math.PI; out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); }
      return out;
    }
    case 'poly': return [...s.pts, s.pts[0]];
    default: return [a, b];
  }
}

function rdp(P, eps) {
  if (P.length < 3) return P;
  const [a, b] = [P[0], P[P.length - 1]]; let mi = 0, md = 0;
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  for (let i = 1; i < P.length - 1; i++) {
    const t = l2 ? Math.max(0, Math.min(1, ((P[i][0] - a[0]) * dx + (P[i][1] - a[1]) * dy) / l2)) : 0;
    const d = Math.hypot(a[0] + t * dx - P[i][0], a[1] + t * dy - P[i][1]);
    if (d > md) { md = d; mi = i; }
  }
  if (md <= eps) return [a, b];
  return [...rdp(P.slice(0, mi + 1), eps).slice(0, -1), ...rdp(P.slice(mi), eps)];
}
const turn = (p, q, r) => { const a = Math.atan2(q[1] - p[1], q[0] - p[0]), b = Math.atan2(r[1] - q[1], r[0] - q[0]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; return d; };

/** Returns {kind, pts} for a stroke that looks like a line / ellipse / rectangle / triangle, else null. */
export function recognize(pts) {
  if (pts.length < 6) return null;
  const P = pts.map((p) => [p[0], p[1]]);
  let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i - 1], P[i]);
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h);
  if (diag < 50 || L < 80) return null;
  const a = P[0], b = P[P.length - 1], d = dist(a, b);
  if (d > 0.88 * L) return { kind: 'line', pts: [a, b] };
  if (d > 0.22 * L) return null;
  // ellipse: constant normalised radius around the bbox centre
  if (w > 20 && h > 20) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rs = P.map((p) => Math.hypot((p[0] - cx) / (w / 2), (p[1] - cy) / (h / 2)));
    const m = rs.reduce((s, r) => s + r, 0) / rs.length, sd = Math.sqrt(rs.reduce((s, r) => s + (r - m) ** 2, 0) / rs.length);
    if (sd < 0.09 && m > 0.85 && m < 1.15) return { kind: 'ellipse', pts: [[x0, y0], [x1, y1]] };
  }
  let v = rdp(P, 0.07 * diag);
  if (dist(v[0], v[v.length - 1]) < 0.2 * diag) v.pop();
  for (let changed = true; changed && v.length > 3;) { // drop near-collinear vertices (cyclic)
    changed = false;
    for (let i = 0; i < v.length; i++) if (turn(v[(i + v.length - 1) % v.length], v[i], v[(i + 1) % v.length]) < 0.45) { v.splice(i, 1); changed = true; break; }
  }
  if (v.length === 3) return { kind: 'poly', pts: v };
  if (v.length === 4) {
    const axis = v.every((p, i) => { const q = v[(i + 1) % 4], ang = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) % (Math.PI / 2); return Math.min(ang, Math.PI / 2 - ang) < 0.3; });
    return axis ? { kind: 'rect', pts: [[x0, y0], [x1, y1]] } : { kind: 'poly', pts: v };
  }
  return null;
}
