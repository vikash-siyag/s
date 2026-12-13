// Lesson view: content stage + annotation overlay + prev/next.
import { Board } from '../whiteboard/engine.js';
import { Annotator } from '../whiteboard/annotator.js';
import { mountToolbar } from '../smartboard/toolbar.js';
import { lockGestures } from '../smartboard/shell.js';
import { lessonUrl } from '../content/index.js';
import { href } from '../router.js';
import { loadBoard, autosave } from '../whiteboard/store.js';

const boards = new Map(); // in-memory cache; IndexedDB is the source of truth between sessions
let teardown = null;
export function leaveLesson() { teardown?.(); teardown = null; lockGestures(false); }

export function renderLesson(root, index, ctx) {
  leaveLesson();
  const { cls, sub, ch, lesson } = ctx, key = [cls.id, sub.id, ch.id, lesson.id].join('/');
  root.className = 'lesson'; root.innerHTML = '<div class="stage"></div>';
  const stage = root.firstElementChild, url = lessonUrl(cls.id, sub.id, ch.id, lesson);
  let frame = null;
  if (lesson.type === 'html') {
    frame = document.createElement('iframe');
    frame.title = lesson.title_en; frame.setAttribute('sandbox', 'allow-scripts'); // no same-origin: lessons cannot touch the app
    frame.src = url; stage.append(frame);
    frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch {} });
  } else {
    stage.insertAdjacentHTML('beforeend', `<div class="card"><h1>${lesson.title_en}</h1><p>The ${lesson.type.toUpperCase()} viewer arrives in a later phase.</p><a class="btn primary" target="_blank" rel="noopener" href="${url}">Open file</a></div>`);
  }
  let fresh = false;
  if (!boards.has(key)) { boards.set(key, new Board()); fresh = true; }
  const board = boards.get(key), ann = new Annotator(stage, board, lesson.id);
  if (fresh) loadBoard('lesson:' + key).then((d) => { if (d && !board.canUndo) { try { board.load(d); } catch {} } });
  const offSave = autosave(board, 'lesson:' + key);
  const offBar = mountToolbar(ann);
  lockGestures(true);
  // keep clicker/arrow keys flowing to the lesson after drawing
  ann.onStrokeEnd = () => { try { frame?.contentWindow.focus(); } catch {} };
  const onKey = (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? ann.board.redo() : ann.board.undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); ann.board.redo(); }
    else if (e.key === 'Escape') document.body.classList.remove('focus');
  };
  addEventListener('keydown', onKey);
  teardown = () => { removeEventListener('keydown', onKey); offSave(); offBar(); ann.destroy(); };

  const i = ch.lessons.indexOf(lesson), prev = ch.lessons[i - 1], next = ch.lessons[i + 1];
  return { prev: prev && href(cls.id, sub.id, ch.id, prev.id), next: next && href(cls.id, sub.id, ch.id, next.id) };
}
