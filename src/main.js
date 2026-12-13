import { segs, onRoute } from './router.js';
import { loadIndex, resolve, remember } from './content/index.js';
import { crumbs, renderBrowse, renderDrawer } from './ui/views.js';
import { renderLesson, leaveLesson } from './ui/lesson.js';
import { setFocus } from './smartboard/shell.js';

const top = document.getElementById('top'), app = document.getElementById('app'), drawer = document.getElementById('drawer');
let index;

function chrome(path, nav = {}) {
  top.innerHTML = `<button class="ibtn" id="menu" aria-label="Menu / सूची" aria-expanded="${!drawer.hidden}">☰</button><nav class="crumbs" aria-label="Breadcrumb">${crumbs(index, path)}</nav>
    ${nav.prev !== undefined ? `<a class="btn" ${nav.prev ? `href="${nav.prev}"` : 'disabled aria-disabled="true"'} aria-label="Previous lesson">◀</a><a class="btn" ${nav.next ? `href="${nav.next}"` : 'disabled aria-disabled="true"'} aria-label="Next lesson">▶</a><button class="ibtn" id="focus" aria-label="Focus mode">🎯</button>` : ''}`;
  top.querySelector('#menu').onclick = () => { drawer.hidden = !drawer.hidden; };
  top.querySelector('#focus')?.addEventListener('click', () => setFocus(true));
}

function route() {
  const path = segs(); drawer.hidden = true; setFocus(false); leaveLesson();
  const r = resolve(index, path);
  renderDrawer(drawer, index, path);
  if (r.lesson) {
    remember(path);
    const nav = renderLesson(app, index, r); chrome(path, nav);
  } else { renderBrowse(app, index, path); chrome(path); app.focus({ preventScroll: true }); }
  document.title = (r.lesson?.title_en || r.ch?.title_en || 'Smartboard Classroom') + ' · Smartboard';
}

loadIndex().then((i) => { index = i; onRoute(route); }).catch((e) => { app.innerHTML = `<div class="page"><div class="empty">${e.message}</div></div>`; });
