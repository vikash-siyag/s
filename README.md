# Smartboard Classroom

A free, 100% static smartboard site for GitHub Pages: lessons organised Class → Subject → Chapter → Lesson, with a drawing layer on top of every lesson.
**Status: Phase 2** done: navigation, full-screen/focus, pen, highlighter, erasers, shapes (+ hold-to-snap), text, sticky notes, images, multi-page whiteboard, backgrounds, PNG/PDF/JSON export, annotations saved per lesson. Phase 3 (maths tools, quiz, notes, search, themes, PWA, Markdown/PDF viewers) is next.

## Run locally
```
npm run dev        # builds the index and serves http://localhost:8080
npm test           # unit tests (Node 20+, no installs needed)
python3 tests/e2e_phase1.py && python3 tests/e2e_phase2.py   # browser tests (pip install playwright; dev server running)
```

## Add a lesson in 3 steps
1. Put a file in a chapter folder, e.g. `content/class-11/maths/ch-09-straight-lines/06-new-lesson.html` (`.html` today; `.md` / `.pdf` viewers come in Phase 3). The number prefix sets the order.
2. (Optional) name it in that chapter's `meta.json` under `"lessons"` (see the sample).
3. `git add . && git commit -m "new lesson" && git push`. GitHub rebuilds the index and redeploys.

New class / subject / chapter = new folder (+ optional `meta.json` with `title_en`, `title_hi`, `order`, `icon`).

## Deploy to GitHub Pages
Repo → Settings → Pages → Source: **GitHub Actions**. Push to `main`; `.github/workflows/deploy.yml` tests, builds `dist/` and publishes. All paths are relative, so it works under `/repo-name/`.

## Layout
`scripts/` index + build + dev server · `content/` lessons · `src/content` index helpers · `src/ui` views · `src/smartboard` fullscreen, focus, toolbar · `src/whiteboard` engine (pure, tested), renderer, input · `tests/` unit + browser test.

## Smartboard notes
- HTML lessons run in `sandbox="allow-scripts"` (no same-origin), so they cannot touch the app.
- Pen beats touch (palm rejection for 10 s after the last pen event); contacts larger than 40 px are ignored; two fingers never draw.
- Drawing is vector data in a 1920-unit logical space, so it is resolution independent.
- Two sample decks load Google Fonts online; offline they fall back to system fonts.

## Whiteboard guide (Phase 2)
- **Shapes:** ▭ button → pick line / arrow / rectangle / circle / triangle, then drag. With the **pen**, draw a rough circle, rectangle, triangle or straight line and **hold still ~0.6 s**: it snaps to a clean shape.
- **Text / sticky note:** tap 🔤 or 🗒️, tap the board, type (Hindi or English), tap elsewhere to finish. Remove with the ⌫ eraser.
- **Images:** 🖼️ button, or paste an image (Ctrl+V). **Line style** button cycles solid / dashed / dotted.
- **Pages:** 📄 button. Page 1 is drawn over the lesson; new pages are blank whiteboards. Add, copy, reorder, delete (all undoable). ⋯ menu sets the background: lesson, white, black, chalkboard, graph, lined, dots.
- **Saved automatically** in this browser (IndexedDB) per lesson. Use ⋯ → JSON backup to move them to another computer.
- **Export:** PNG (this page), PDF (all pages, "share to students"), JSON. Exports contain your writing on the page background. The lesson underneath is in a sandboxed frame and cannot be captured, so use a white or graph page for handouts.
