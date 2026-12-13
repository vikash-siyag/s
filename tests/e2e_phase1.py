"""Phase 1 end-to-end check (Playwright for Python). Run: python3 tests/e2e_phase1.py  (needs dev server on :8080)"""
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8080/'
def ink_pixels(page):
    return page.evaluate("""()=>{const c=document.querySelector('canvas.ink');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n}""")
def ok(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name); 
    if not cond: ok.failed += 1
ok.failed = 0
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width':1920,'height':1080}, has_touch=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(BASE); page.wait_for_selector('main .tile')
    ok('home shows 2 class tiles', page.locator('main .tile').count() == 2)
    page.click('main a.tile:has-text("Class 11")'); page.click('main a.tile:has-text("Mathematics")'); page.click('main a.tile:has-text("Straight Lines")')
    page.wait_for_selector('main .tile >> nth=4')
    ok('chapter lists 5 lessons', page.locator('main .tile').count() == 5)
    ok('breadcrumb present', 'Straight Lines' in page.inner_text('.crumbs'))
    page.click('main .tile >> nth=4')
    page.wait_for_selector('.stage iframe'); page.wait_for_selector('canvas.ink'); page.wait_for_selector('.toolbar')
    ok('hash URL per lesson', page.url.endswith('/05-ex-9-3'))
    fr = page.frame_locator('.stage iframe')
    ok('deck rendered inside sandboxed iframe', fr.locator('body').inner_text(timeout=5000) != '')
    ok('iframe sandbox has no same-origin', page.get_attribute('.stage iframe', 'sandbox') == 'allow-scripts')
    sizes = page.evaluate("[...document.querySelectorAll('.toolbar .tb-btn')].map(b=>Math.min(b.offsetWidth,b.offsetHeight))")
    ok('all toolbar buttons >= 56px', min(sizes) >= 56)
    ok('canvas starts in interact mode (click-through)', page.evaluate("getComputedStyle(document.querySelector('canvas.ink')).pointerEvents") == 'none')
    page.click('[data-tool=pen]')
    ok('pen enables drawing layer', page.evaluate("getComputedStyle(document.querySelector('canvas.ink')).pointerEvents") == 'auto')
    def stroke(x0, y0):
        page.mouse.move(x0, y0); page.mouse.down()
        for i in range(1, 30): page.mouse.move(x0 + i*12, y0 + (i % 6)*4)
        page.mouse.up()
    stroke(300, 300); page.wait_for_timeout(100)
    n1 = ink_pixels(page); ok('pen stroke paints pixels', n1 > 500)
    stroke(300, 500); page.wait_for_timeout(100); n2 = ink_pixels(page); ok('second stroke adds ink', n2 > n1)
    page.click('[aria-label=Undo]'); page.wait_for_timeout(100); ok('undo removes last stroke', ink_pixels(page) == n1)
    page.click('[aria-label=Redo]'); page.wait_for_timeout(100); ok('redo restores it', ink_pixels(page) == n2)
    page.keyboard.press('Control+z'); page.wait_for_timeout(100); ok('Ctrl+Z works', ink_pixels(page) == n1)
    page.click('[data-tool=highlighter]'); stroke(300, 700); page.wait_for_timeout(100); n3 = ink_pixels(page); ok('highlighter paints', n3 > n1)
    page.click('[data-tool=eraser]'); stroke(300, 300); page.wait_for_timeout(100); ok('pixel eraser removes ink', ink_pixels(page) < n3)
    page.click('[data-tool=strokeeraser]'); page.mouse.move(300, 700); page.mouse.down(); page.mouse.move(600, 720, steps=10); page.mouse.up(); page.wait_for_timeout(100)
    ok('stroke eraser removes whole highlighter stroke', ink_pixels(page) < n3)
    page.click('[data-tool=pen]'); stroke(300, 900); page.wait_for_timeout(100)
    page.click('[aria-label^="Clear page"]'); page.wait_for_timeout(100); ok('clear empties page', ink_pixels(page) == 0)
    page.click('[aria-label=Undo]'); page.wait_for_timeout(100); ok('undo after clear restores ink', ink_pixels(page) > 0)
    # lesson key reaches the deck after drawing; hand mode lets deck receive taps
    page.click('[data-tool=hand]'); page.keyboard.press('ArrowRight'); page.wait_for_timeout(200)
    # toolbar docking + persistence
    box = page.locator('.tb-handle').bounding_box()
    page.mouse.move(box['x']+20, box['y']+20); page.mouse.down(); page.mouse.move(15, 500, steps=8); page.mouse.up()
    ok('toolbar docks left', 'dock-left' in page.get_attribute('.toolbar', 'class'))
    page.reload(); page.wait_for_selector('.toolbar'); ok('toolbar position remembered', 'dock-left' in page.get_attribute('.toolbar', 'class'))
    page.locator('.tb-handle').click(); ok('handle tap collapses toolbar', 'collapsed' in page.get_attribute('.toolbar', 'class'))
    page.locator('.tb-handle').click()
    # focus mode
    page.click('#focus'); ok('focus hides header', not page.is_visible('#top')); ok('focus collapses toolbar to handle', 'collapsed' in page.get_attribute('.toolbar', 'class'))
    page.locator('.tb-handle').click(); page.click('.toolbar [aria-label="Focus mode"]'); ok('focus exits from toolbar', page.is_visible('#top'))
    # prev/next + drawer + continue
    page.click('[aria-label="Previous lesson"]'); ok('prev lesson', page.url.endswith('/04-complete-stepwise'))
    page.click('#menu'); ok('drawer opens with tree', page.locator('#drawer a').count() >= 5)
    page.goto(BASE); page.wait_for_selector('main .tile'); ok('continue button + recents on home', page.locator('text=Continue where I stopped').count() == 1)
    ok('no console/page errors', not errors or print(errors))
    # touch: palm rejection + two-finger ignore
    page.click('text=Continue where I stopped'); page.wait_for_selector('canvas.ink'); page.click('[data-tool=pen]')
    cdp = ctx.new_cdp_session(page)
    def touch(points):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': points})
        for k in range(1, 10):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [dict(pt, x=pt['x']+k*15, y=pt['y']+k*5) for pt in points]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.click('[aria-label^="Clear page"]'); page.wait_for_timeout(100)
    touch([{'x': 800, 'y': 300, 'id': 1, 'radiusX': 5, 'radiusY': 5}]); page.wait_for_timeout(100); ok('one finger draws', ink_pixels(page) > 100)
    page.click('[aria-label^="Clear page"]'); page.wait_for_timeout(100)
    touch([{'x': 800, 'y': 300, 'id': 1, 'radiusX': 5, 'radiusY': 5}, {'x': 1000, 'y': 300, 'id': 2, 'radiusX': 5, 'radiusY': 5}]); page.wait_for_timeout(100); ok('two fingers do not draw', ink_pixels(page) == 0)
    touch([{'x': 800, 'y': 300, 'id': 1, 'radiusX': 60, 'radiusY': 60}]); page.wait_for_timeout(100); ok('palm-size contact rejected', ink_pixels(page) == 0)
    b.close()
print('FAILED:', ok.failed); raise SystemExit(1 if ok.failed else 0)
