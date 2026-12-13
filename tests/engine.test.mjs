import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, hitStroke } from '../src/whiteboard/engine.js';
import { buildIndex, parseFrontmatter } from '../scripts/build-index.mjs';

const stroke = (x = 0) => ({ tool: 'pen', color: '#000', size: 4, pts: [[x, 0, .5], [x + 10, 10, .5]] });

test('add / undo / redo', () => {
  const b = new Board(); const s = b.addStroke(stroke());
  assert.equal(b.page.strokes.length, 1);
  b.undo(); assert.equal(b.page.strokes.length, 0);
  b.redo(); assert.equal(b.page.strokes[0].id, s.id);
  assert.equal(b.undo() && b.undo(), false, 'undo beyond history is a no-op');
});
test('new action clears redo', () => {
  const b = new Board(); b.addStroke(stroke()); b.undo(); b.addStroke(stroke(5));
  assert.equal(b.canRedo, false);
});
test('stroke eraser delete restores original order on undo', () => {
  const b = new Board(); const [a, c, d] = [0, 20, 40].map((x) => b.addStroke(stroke(x)));
  b.removeStrokes([a.id, d.id]); assert.deepEqual(b.page.strokes.map((s) => s.id), [c.id]);
  b.undo(); assert.deepEqual(b.page.strokes.map((s) => s.id), [a.id, c.id, d.id]);
  b.redo(); assert.equal(b.page.strokes.length, 1);
});
test('clear is undoable and redoable', () => {
  const b = new Board(); b.addStroke(stroke()); b.addStroke(stroke(9));
  assert.equal(b.clear(), true); assert.equal(b.page.strokes.length, 0);
  assert.equal(b.clear(), false, 'clearing an empty page does nothing');
  b.undo(); assert.equal(b.page.strokes.length, 2);
  b.redo(); assert.equal(b.page.strokes.length, 0);
});
test('serialisation round-trip', () => {
  const b = new Board(); b.addStroke(stroke()); b.addStroke(stroke(7));
  const copy = new Board(JSON.parse(JSON.stringify(b.toJSON())));
  assert.deepEqual(copy.toJSON(), b.toJSON()); assert.equal(copy.canUndo, false);
  assert.throws(() => new Board({ v: 2 }));
});
test('hit testing', () => {
  const s = stroke(); assert.ok(hitStroke(s, 5, 5, 3)); assert.ok(!hitStroke(s, 100, 100, 3));
  assert.ok(!hitStroke({ ...s, tool: 'eraser' }, 5, 5, 3));
});
test('frontmatter parser', () => {
  assert.deepEqual(parseFrontmatter('---\ntitle: Hi\norder: 2\ntags: [a, b]\n---\nbody'), { title: 'Hi', order: 2, tags: ['a', 'b'] });
});
test('content index has sample chapter in order', () => {
  const ch = buildIndex().classes[0].subjects[0].chapters[0];
  assert.equal(ch.id, 'ch-09-straight-lines');
  assert.deepEqual(ch.lessons.map((l) => l.order), [1, 2, 3, 4, 5]);
});

import { recognize, shapePoints } from '../src/whiteboard/shapes.js';
import { makePdf } from '../src/whiteboard/pdf.js';

test('pages: add, duplicate, move, delete, bg are all undoable', () => {
  const b = new Board(); b.addStroke(stroke());
  b.addPage(); assert.equal(b.pages.length, 2); assert.equal(b.cur, 1); assert.equal(b.page.bg, 'white');
  b.setBg('graph'); assert.equal(b.page.bg, 'graph'); b.undo(); assert.equal(b.page.bg, 'white');
  b.setPage(0); b.duplicatePage(); assert.equal(b.pages.length, 3); assert.equal(b.page.strokes.length, 1);
  assert.notEqual(b.page.strokes[0].id, b.pages[0].strokes[0].id, 'duplicate gets fresh ids');
  const id = b.page.id; b.movePage(1); assert.equal(b.pages[2].id, id); b.undo(); assert.equal(b.pages[1].id, id);
  b.deletePage(); assert.equal(b.pages.length, 2); b.undo(); assert.equal(b.pages.length, 3); assert.equal(b.page.id, id);
  while (b.undo()); assert.equal(b.pages.length, 1);
  assert.equal(b.deletePage(), false, 'cannot delete the last page');
});
test('undo of a stroke on another page jumps to that page', () => {
  const b = new Board(); b.addStroke(stroke()); b.addPage(); b.addStroke(stroke(3)); b.setPage(0); b.undo();
  assert.equal(b.cur, 1); assert.equal(b.pages[1].strokes.length, 0);
});
test('hit testing for shapes, text, images', () => {
  const rect = { tool: 'shape', kind: 'rect', size: 4, pts: [[0, 0], [100, 100]] };
  assert.ok(hitStroke(rect, 50, 0, 3)); assert.ok(!hitStroke(rect, 50, 50, 3), 'inside of an unfilled rect is not a hit');
  assert.ok(hitStroke({ tool: 'text', x: 10, y: 10, w: 50, h: 20 }, 30, 20, 2));
  assert.ok(!hitStroke({ tool: 'image', x: 10, y: 10, w: 50, h: 20 }, 300, 300, 2));
});
const along = (poly, step = 4) => { const out = []; for (let i = 1; i < poly.length; i++) { const [a, b] = [poly[i - 1], poly[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n + (k % 3 - 1) * .6, a[1] + (b[1] - a[1]) * k / n + (k % 2) * .6, .5]); } return out; };
test('shape recognition', () => {
  assert.equal(recognize(along([[0, 0], [300, 40]])).kind, 'line');
  const circ = Array.from({ length: 80 }, (_, i) => [200 + 100 * Math.cos(i / 80 * 6.2), 200 + 95 * Math.sin(i / 80 * 6.2), .5]);
  assert.equal(recognize(circ).kind, 'ellipse');
  assert.equal(recognize(along([[0, 0], [200, 0], [200, 120], [0, 120], [0, 0]])).kind, 'rect');
  assert.equal(recognize(along([[100, 120], [0, 120], [0, 0], [100, 0], [100, 120]].map(([x, y]) => [x + 50, y + 30]))).kind, 'rect', 'start mid-edge');
  const tri = recognize(along([[0, 150], [100, 0], [200, 150], [0, 150]]));
  assert.equal(tri.kind, 'poly'); assert.equal(tri.pts.length, 3);
  assert.equal(recognize(along([[0, 0], [100, 80], [200, 0], [300, 90]])), null, 'zigzag is not a shape');
  assert.equal(recognize([[0, 0, .5], [1, 1, .5]]), null);
  assert.equal(shapePoints({ kind: 'rect', pts: [[0, 0], [5, 5]] }).length, 5);
});
test('pdf writer produces a valid xref table', () => {
  const pdf = makePdf([{ jpeg: new Uint8Array([255, 216, 255, 217]), w: 100, h: 60 }, { jpeg: new Uint8Array([255, 216, 255, 217]), w: 100, h: 60 }]);
  const txt = Buffer.from(pdf).toString('latin1');
  assert.ok(txt.startsWith('%PDF-1.4')); assert.ok(txt.trimEnd().endsWith('%%EOF'));
  const start = +/startxref\n(\d+)/.exec(txt)[1]; assert.ok(txt.slice(start).startsWith('xref'));
  const rows = txt.slice(start).split('\n').slice(3, 3 + 8).map((r) => r.slice(0, 10));
  rows.forEach((o, i) => assert.ok(txt.slice(+o).startsWith(`${i + 1} 0 obj`), `object ${i + 1} offset`));
  assert.match(txt, /\/Count 2/);
});
