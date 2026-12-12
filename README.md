# Smartboard Classroom

A free, 100% static smartboard site for GitHub Pages: lessons organised Class → Subject → Chapter → Lesson, with a drawing layer on top of every lesson.
**Status: Phase 1** (navigation, full-screen/focus mode, pen, highlighter, erasers, undo/redo). Phases 2–3 are next.

## Run locally
```
npm run dev        # builds the index and serves http://localhost:8080
npm test           # unit tests (Node 20+, no installs needed)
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
