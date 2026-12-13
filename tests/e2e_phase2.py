"""Phase 2 end-to-end check. Run with dev server on :8080."""
import json, base64, struct, zlib
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8080/'
def ok(name, cond):
    print(('PASS ' if cond else 'FAIL ') + name)
    if not cond: ok.failed += 1
ok.failed = 0
def ink(page):
    return page.evaluate("""()=>{const c=document.querySelector('canvas.ink');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n}""")
def png_bytes():
    raw = b''.join(b'\x00' + b'\xff\x00\x00\xff' * 8 for _ in range(8))
    def ch(t, d): c = struct.pack('>I', len(d)) + t + d; return c + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', 8, 8, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
def items(page):
    return page.evaluate("()=>new Promise(r=>{const q=indexedDB.open('smartboard-classroom',1);q.onsuccess=()=>{const g=q.result.transaction('boards').objectStore('boards').getAll();g.onsuccess=()=>r(g.result)}})")
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width':1920,'height':1080}, accept_downloads=True)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and 'ERR_NAME_NOT_RESOLVED' not in m.text and errors.append(m.text))
    page.goto(BASE + '#/class-11/maths/ch-09-straight-lines/05-ex-9-3'); page.wait_for_selector('canvas.ink'); page.wait_for_selector('.toolbar')
    # shapes by drag
    page.click('[aria-label=Shapes]'); page.click('.pop >> text=Rectangle')
    page.mouse.move(300, 250); page.mouse.down(); page.mouse.move(600, 450, steps=8); page.mouse.up(); page.wait_for_timeout(100)
    n_rect = ink(page); ok('rectangle drawn by drag', n_rect > 800)
    page.click('[aria-label=Shapes]'); page.click('.pop >> text=Arrow'); page.mouse.move(700, 250); page.mouse.down(); page.mouse.move(1000, 400, steps=8); page.mouse.up(); page.wait_for_timeout(100)
    ok('arrow drawn', ink(page) > n_rect)
    page.click('[aria-label^="Line style"]'); page.click('[aria-label=Shapes]'); page.click('.pop >> text=Circle'); page.mouse.move(1200, 250); page.mouse.down(); page.mouse.move(1450, 450, steps=8); page.mouse.up(); page.wait_for_timeout(100)
    ok('dashed circle drawn', ink(page) > n_rect)
    page.click('[aria-label=Undo]'); page.click('[aria-label=Undo]'); page.click('[aria-label=Undo]'); page.wait_for_timeout(100); ok('undo all shapes', ink(page) == 0)
    # hold-to-snap: draw a wobbly circle then hold still
    page.click('[data-tool=pen]'); import math
    page.mouse.move(1000 + 150, 600); page.mouse.down()
    for i in range(1, 60): a = i / 59 * 6.28; page.mouse.move(1000 + 150 * math.cos(a) + (i % 3), 600 + 140 * math.sin(a) + (i % 2), steps=1)
    page.wait_for_timeout(900); page.mouse.up(); page.wait_for_timeout(100)
    page.wait_for_timeout(900); data = items(page); kinds = [s.get('kind') or s['tool'] for d in data for pg in d['pages'] for s in pg['strokes']]
    ok('held pen stroke snapped to an ellipse shape', 'ellipse' in kinds)
    # text (Hindi + English)
    page.click('[data-tool=text]'); page.mouse.click(300, 700); page.wait_for_selector('textarea.tbox'); page.keyboard.insert_text('सरल रेखा y = mx + c'); page.mouse.click(900, 900); page.wait_for_timeout(150)
    ok('text box closed and committed', page.locator('textarea.tbox').count() == 0)
    page.click('[data-tool=sticky]'); page.mouse.click(1300, 700); page.keyboard.insert_text('Remember: slope'); page.mouse.click(300, 950); page.wait_for_timeout(900)
    data = items(page); tools = [s['tool'] for d in data for pg in d['pages'] for s in pg['strokes']]
    ok('text and sticky stored', 'text' in tools and 'sticky' in tools)
    ok('Hindi text stored intact', any('सरल रेखा' in s.get('text', '') for d in data for pg in d['pages'] for s in pg['strokes']))
    # image insert
    page.set_input_files('input[type=file][accept="image/*"]', files=[{'name': 'a.png', 'mimeType': 'image/png', 'buffer': png_bytes()}]); page.wait_for_timeout(500)
    page.wait_for_timeout(900); ok('image inserted and stored', 'image' in [s['tool'] for d in items(page) for pg in d['pages'] for s in pg['strokes']])
    # stroke eraser removes text
    before = len([s for d in items(page) for pg in d['pages'] for s in pg['strokes'] if s['tool'] == 'text'])
    page.click('[data-tool=strokeeraser]'); page.mouse.move(310, 715); page.mouse.down(); page.mouse.move(340, 720, steps=4); page.mouse.up(); page.wait_for_timeout(900)
    after = len([s for d in items(page) for pg in d['pages'] for s in pg['strokes'] if s['tool'] == 'text'])
    ok('stroke eraser deletes a text box', after == before - 1)
    # pages
    page.click('[aria-label^="Pages"]'); page.click('.pop >> text=＋ Page'); page.wait_for_timeout(100)
    ok('new page is blank white whiteboard', ink(page) == 0 and 'rgb(255, 255, 255)' in page.evaluate("getComputedStyle(document.querySelector('.pagebg')).backgroundColor"))
    ok('page counter 2/2', '2/2' in page.inner_text('[aria-label^="Pages"]'))
    page.click('[aria-label="More"], [aria-label^="Background and export"]'); page.click('.pop >> text=Graph'); page.wait_for_timeout(100)
    ok('graph background applied', 'linear-gradient' in page.evaluate("document.querySelector('.pagebg').style.background") or 'linear-gradient' in page.evaluate("getComputedStyle(document.querySelector('.pagebg')).backgroundImage"))
    page.click('[data-tool=pen]'); page.mouse.move(400, 400); page.mouse.down(); page.mouse.move(900, 600, steps=10); page.mouse.up(); page.wait_for_timeout(100)
    # exports
    with page.expect_download() as d: page.click('.pop >> text=PNG')
    dl = d.value; path = dl.path(); sig = open(path, 'rb').read(8); ok('PNG export downloads a real PNG', sig == b'\x89PNG\r\n\x1a\n')
    page.click('[aria-label^="Background and export"]') if page.locator('.pop').is_hidden() else None
    with page.expect_download() as d: page.click('.pop >> text=PDF for students')
    pdf = open(d.value.path(), 'rb').read(); ok('PDF export is a 2-page PDF', pdf.startswith(b'%PDF-1.4') and b'/Count 2' in pdf and pdf.rstrip().endswith(b'%%EOF'))
    with page.expect_download() as d: page.click('.pop >> text=JSON backup')
    j = json.load(open(d.value.path())); ok('JSON backup has 2 pages', j['v'] == 1 and len(j['pages']) == 2)
    page.click('[aria-label^="Pages"]') if page.locator('.pop .thumbs').count() == 0 else None
    # persistence across reload (IndexedDB)
    page.wait_for_timeout(900); page.reload(); page.wait_for_selector('canvas.ink'); page.wait_for_timeout(600)
    ok('pages restored after reload', '2/2' in page.inner_text('[aria-label^="Pages"]'))
    page.click('[aria-label^="Pages"]'); page.click('.pop .thumb >> nth=0'); page.wait_for_timeout(200)
    ok('page 1 annotations restored (ink present)', ink(page) > 500)
    # navigating away and back keeps them; other lesson is separate
    page.goto(BASE + '#/class-11/maths/ch-09-straight-lines/01-smartboard-short'); page.wait_for_selector('canvas.ink'); page.wait_for_timeout(400)
    ok('annotations are per lesson', ink(page) == 0 and '1/1' in page.inner_text('[aria-label^="Pages"]'))
    # undo of page delete
    page.click('[aria-label^="Pages"]'); page.click('.pop >> text=＋ Page'); page.once('dialog', lambda d: d.accept()); page.click('.pop >> text=Delete'); page.wait_for_timeout(100)
    ok('delete page then undo restores it', '1/1' in page.inner_text('[aria-label^="Pages"]')); page.click('[aria-label=Undo]'); ok('undo restores deleted page', '2/2' in page.inner_text('[aria-label^="Pages"]'))
    ok('no console/page errors', not errors or print(errors))
    b.close()
print('FAILED:', ok.failed); raise SystemExit(1 if ok.failed else 0)
