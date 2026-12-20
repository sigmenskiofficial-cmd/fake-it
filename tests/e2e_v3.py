"""Browser checks for the v3 features: Bulgarian words, Undercover mode, custom packs, scoreboard, new categories, web-app files.
Run with the local server on :8765 (cd src/www && python3 -m http.server 8765)."""
import json, re
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8765/index.html'
res = []; errs = []
CYR = re.compile('[Ѐ-ӿ]')
NEW = ['bg-food', 'bg-traditions', 'bugs', 'farm', 'beach', 'winter', 'camping', 'office', 'childhood', 'spooky', 'detective']
def ok(name, cond, info=''):
    res.append((name, bool(cond))); print(('  ok  ' if cond else 'FAIL  ') + name + ((' ' + str(info)) if (not cond and info) else ''))
def mk(p, w=390, h=844):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    return b, c, pg
def act(pg, a, **attrs):
    pg.click('[data-a="%s"]' % a + ''.join('[data-%s="%s"]' % (k, v) for k, v in attrs.items()))
def ev(pg, js): return pg.evaluate(js)
def start(pg, names):
    act(pg, 'play'); pg.wait_for_timeout(200)
    ev(pg, "FakeItApp.ACT.setn({dataset:{n:'%d'}})" % len(names)); pg.wait_for_timeout(100)
    for i, n in enumerate(names): pg.fill('.pin[data-i="%d"]' % i, n)
    act(pg, 'startgame'); pg.wait_for_timeout(250)
def reveal_all(pg, n, shots=None):
    faces = []
    for i in range(n):
        act(pg, 'tap'); pg.wait_for_timeout(120)
        cls = pg.get_attribute('#face .face', 'class'); big = pg.inner_text('#face .big'); html = pg.inner_html('#face')
        x = None
        if 'xbtn' in html:
            pg.click('.xbtn'); pg.wait_for_timeout(60); x = (pg.inner_text('.xbtn'), pg.inner_text('.xbox'))
        if shots and i in shots: pg.screenshot(path=shots[i])
        faces.append({'cls': cls, 'big': big, 'x': x})
        act(pg, 'hide'); pg.wait_for_timeout(80)
    return faces
def vote_for(pg, n, target):
    act(pg, 'starttalk'); pg.wait_for_timeout(150); act(pg, 'tovote'); pg.wait_for_timeout(200)
    for v in range(n):
        act(pg, 'vimin'); pg.wait_for_timeout(60)
        act(pg, 'vpick', k=str(target if v != target else (target + 1) % n)); act(pg, 'vlock'); pg.wait_for_timeout(60)
    pg.wait_for_timeout(200)

with sync_playwright() as p:
    # ---------- fresh install: new categories on, Bulgarian names, web-app files ----------
    b, c, pg = mk(p); pg.goto(URL); pg.wait_for_timeout(400)
    sel = ev(pg, "FakeItApp.P.selected")
    ok('fresh install: starts on the Everyday preset (everyday words only)', len(sel) == 32 and 'food' in sel and 'dinosaurs' not in sel and 'bg-traditions' not in sel, len(sel))
    ok('fresh install: all 73 categories exist', ev(pg, "FAKEIT_DATA.categories.length") == 73)
    m = ev(pg, "fetch('manifest.webmanifest').then(r=>r.json())")
    ok('web app manifest served (name, standalone, icons)', m['name'] == 'Fake It' and m['display'] == 'standalone' and len(m['icons']) == 3)
    ok('offline worker file and icons served', ev(pg, "Promise.all(['sw.js','icons/icon-192.png','icons/icon-512.png'].map(u=>fetch(u).then(r=>r.ok))).then(a=>a.every(Boolean))"))
    ok('no service worker over plain http / inside a frame', ev(pg, "navigator.serviceWorker.getRegistrations().then(r=>r.length)") == 0)
    # Bulgarian UI shows Bulgarian category names; search works in both languages
    act(pg, 'to-settings'); pg.wait_for_timeout(150); act(pg, 'lang', v='bg'); pg.wait_for_timeout(150)
    ok('word language follows Bulgarian UI by default', 'Български' in pg.inner_text('[data-a="wlang"].on'))
    act(pg, 'back'); act(pg, 'to-categories'); pg.wait_for_timeout(200)
    names = pg.locator('.row .nm').all_inner_texts()
    ok('category names are Bulgarian in Bulgarian UI', any('Храна' in x for x in names) and any('Българска кухня' in x for x in names))
    pg.fill('#q', 'Food'); pg.wait_for_timeout(100); a1 = pg.locator('.row').count()
    pg.fill('#q', 'кухня'); pg.wait_for_timeout(100); a2 = pg.locator('.row').count()
    ok('category search matches English and Bulgarian names', a1 >= 2 and a2 >= 2, (a1, a2))
    pg.fill('#q', ''); pg.screenshot(path='shots/20-categories-bg.png')
    act(pg, 'back'); pg.wait_for_timeout(150)
    # ---------- Bulgarian words round ----------
    start(pg, ['Ани', 'Иво', 'Мая'])
    faces = reveal_all(pg, 3, shots={0: 'shots/21-bg-card-a.png', 1: 'shots/22-bg-card-b.png', 2: 'shots/23-bg-card-c.png'})
    r = ev(pg, "FakeItApp.G.round")
    crew = [f for f in faces if 'crew' in f['cls']]; imp = [f for f in faces if 'imp' in f['cls']]
    ok('Bulgarian round: secret word is in Bulgarian', r['wl'] == 'bg' and bool(CYR.search(r['word'])), r['word'])
    ok('crew cards show the Bulgarian word', all(f['big'] == r['word'] for f in crew) and len(crew) == 2)
    ok('crew "Какво означава?" shows explanation + English original', all(f['x'] and 'Какво означава' in f['x'][0] and 'На английски' in f['x'][1] for f in crew), crew[0]['x'] if crew else None)
    ok('impostor gets a Bulgarian hint and no explain button', len(imp) == 1 and bool(CYR.search(imp[0]['big'])) and imp[0]['x'] is None and r['word'] not in imp[0]['big'])
    ok('final-guess choices are Bulgarian', all(CYR.search(x) for x in r['choices']) and r['word'] in r['choices'])
    ev(pg, "FakeItApp.go('home',true)")
    # back to English UI + English words for the next checks
    act(pg, 'to-settings'); pg.wait_for_timeout(100); act(pg, 'lang', v='en'); pg.wait_for_timeout(100)
    act(pg, 'wlang', v='en'); pg.wait_for_timeout(100)
    # ---------- Undercover ----------
    act(pg, 'to-modes'); pg.wait_for_timeout(150); act(pg, 'pickmode', m='undercover'); pg.wait_for_timeout(100); act(pg, 'modesdone'); pg.wait_for_timeout(150)
    ok('settings: Undercover selected, hint setting marked unused', ev(pg, "FakeItApp.P.mode") == 'undercover' and 'Not used in Undercover' in pg.inner_text('.scroll'))
    pg.screenshot(path='shots/24-settings-v3.png', full_page=True)
    act(pg, 'back'); pg.wait_for_timeout(150)
    start(pg, ['Ana', 'Bo', 'Cy', 'Dee'])
    ok('undercover round starts', ev(pg, "FakeItApp.phase") == 'reveal')
    faces = reveal_all(pg, 4, shots={0: 'shots/25-undercover-card.png'})
    r = ev(pg, "FakeItApp.G.round"); words = [f['big'] for f in faces]
    ok('undercover: every card looks like a civilian card', all('crew' in f['cls'] for f in faces))
    impi = r['impostors'][0]
    ok('undercover: impostor card shows the decoy, others the word', words[impi] == r['decoy'] and all(w == r['word'] for i, w in enumerate(words) if i != impi) and r['decoy'] != r['word'], (words, r['word'], r['decoy']))
    vote_for(pg, 4, impi)
    ok('accusation after votes', ev(pg, "FakeItApp.phase") == 'accusation')
    act(pg, 'accnext'); pg.wait_for_timeout(250)
    ok('final chance offered to the caught undercover impostor', ev(pg, "FakeItApp.phase") == 'finalguess')
    ch = pg.locator('[data-a=gpick]').all_inner_texts()
    ok('decoy is never one of the final-guess choices', r['decoy'] not in ch and r['word'] in ch, ch)
    wrong = [i for i, x in enumerate(ch) if x != r['word']][0]
    act(pg, 'gpick', k=str(wrong)); act(pg, 'glock'); pg.wait_for_timeout(300)
    ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(300)
    txt = pg.inner_text('#res')
    ok('results show the impostor\'s word', "Impostor's word" in txt and r['decoy'] in txt)
    # ---------- Scoreboard ----------
    board = pg.inner_text('#board')
    pts = ev(pg, "FakeItApp.G.roundPts")
    ok('scoreboard: civilians who voted right get 2, impostor 0', pts[impi] == 0 and all(pts[i] == 2 for i in range(4) if i != impi), pts)
    ok('scoreboard card lists all 4 players with +points', all(n in board for n in ['Ana', 'Bo', 'Cy', 'Dee']) and pg.locator('#board .plus').count() == 3)
    pg.screenshot(path='shots/26-results-board.png', full_page=True)
    act(pg, 'again'); pg.wait_for_timeout(250)
    faces = reveal_all(pg, 4); r2 = ev(pg, "FakeItApp.G.round"); imp2 = r2['impostors'][0]
    vote_for(pg, 4, (imp2 + 1) % 4)  # wrong person -> impostor wins
    act(pg, 'accnext'); pg.wait_for_timeout(300)
    pts2 = ev(pg, "FakeItApp.G.roundPts"); tot = ev(pg, "FakeItApp.P.board")
    ok('scoreboard: impostor win gives +2 and totals add up across rounds', pts2[imp2] == 2 and sum(v['pts'] for v in tot.values()) == sum(pts) + sum(pts2), (pts2, tot))
    act(pg, 'resetboardq'); pg.wait_for_timeout(100); act(pg, 'mok'); pg.wait_for_timeout(200)
    ok('scoreboard reset clears points', ev(pg, "Object.keys(FakeItApp.P.board).length") == 0 and pg.locator('#board .plus').count() == 0)
    ok('results do not replay the animation after a reset', ev(pg, "[...document.querySelectorAll('#res .stg')].every(e=>e.classList.contains('show'))"))
    act(pg, 'tomenu'); pg.wait_for_timeout(150)
    ev(pg, "FakeItApp.P.mode='classic'"); pg.wait_for_timeout(50)
    # ---------- Custom packs ----------
    act(pg, 'to-categories'); pg.wait_for_timeout(150); act(pg, 'newpack'); pg.wait_for_timeout(150)
    ok('pack editor opens', ev(pg, "FakeItApp.phase") == 'pack')
    pg.fill('#pkname', 'Our jokes'); pg.fill('#pktext', 'Cake - cake shop\nTea'); act(pg, 'savepack'); pg.wait_for_timeout(150)
    e = pg.inner_text('#pkerr')
    ok('pack editor blocks giveaway hints and too few words', 'gives away' in e and 'at least 5' in e and ev(pg, "FakeItApp.phase") == 'pack', e)
    pg.fill('#pktext', 'Uncle Pesho - grill master\nThe blue car\nSpider-Man\nBanitsa Sunday - breakfast\nKaraoke night\nLost keys - every morning')
    pg.wait_for_timeout(100); ok('live word count', '6 words' in pg.inner_text('#pkcount'))
    pg.screenshot(path='shots/27-pack-editor.png')
    act(pg, 'savepack'); pg.wait_for_timeout(200)
    cp = ev(pg, "FakeItApp.P.custom"); pid = cp[0]['id'] if cp else None
    ok('pack saved, auto-selected, listed first with badge', len(cp) == 1 and pid in ev(pg, "FakeItApp.P.selected") and 'Our jokes' in pg.inner_text('.row') and 'yours' in pg.inner_text('.row'))
    ok('hyphenated word kept whole', any(w[1] == 'Spider-Man' and w[2] == '' for w in cp[0]['words']))
    pg.screenshot(path='shots/28-categories-custom.png')
    act(pg, 'cnone'); pg.click('[data-a=tc][data-id="%s"]' % pid); act(pg, 'back'); pg.wait_for_timeout(150)
    seen = set()
    for k in range(3):
        ev(pg, "FakeItApp.go('home',true)"); start(pg, ['Ana', 'Bo', 'Cy'])
        r = ev(pg, "FakeItApp.G.round"); seen.add(r['word'])
        ok('custom round %d uses the pack' % (k + 1), r['catId'] == pid and r['word'] in [w[1] for w in cp[0]['words']])
        if not r['hint']['text']: ok('no-hint custom word: impostor sees the pack name', r['hint']['level'] == 'hard')
    faces = reveal_all(pg, 3); imp = [f for f in faces if 'imp' in f['cls']][0]
    ok('impostor card text comes from the pack (hint or pack name)', r['hint']['level'] == 'hard' and 'Our jokes' in imp['big'] or (r['hint']['text'] and r['hint']['text'] in imp['big']))
    ev(pg, "FakeItApp.go('home',true)")
    act(pg, 'to-categories'); pg.wait_for_timeout(150); pg.click('[data-a=editpack][data-id="%s"]' % pid); pg.wait_for_timeout(150)
    ok('edit pack restores name and words', pg.input_value('#pkname') == 'Our jokes' and 'Spider-Man' in pg.input_value('#pktext'))
    act(pg, 'delpackq'); pg.wait_for_timeout(100); act(pg, 'mok'); pg.wait_for_timeout(200)
    ok('pack deleted and unselected', ev(pg, "FakeItApp.P.custom.length") == 0 and pid not in ev(pg, "FakeItApp.P.selected") and ev(pg, "FakeItApp.phase") == 'categories')
    act(pg, 'back'); pg.wait_for_timeout(100)
    ok('categories back returns where you came from', ev(pg, "FakeItApp.phase") == 'home')
    # how to play has the new steps
    act(pg, 'to-howto'); pg.wait_for_timeout(150)
    ok('how to play: 11 steps incl. Undercover, Bulgarian words, own packs, clue tips', pg.locator('.step').count() == 11 and 'Undercover' in pg.inner_text('.scroll'))
    b.close()
    # ---------- upgrade from the previous version: new categories get switched on ----------
    b, c, pg = mk(p); pg.goto(URL); pg.wait_for_timeout(300)
    ev(pg, """(()=>{const old=FAKEIT_DATA.categories.map(c=>c.id).filter(id=>!%s.includes(id)).slice(0,20);
      localStorage.setItem('fakeit-v2',JSON.stringify({selected:old,names:['A','B','C'],lang:'en'}));})()""" % json.dumps(NEW))
    pg.reload(); pg.wait_for_timeout(300)
    sel = ev(pg, "FakeItApp.P.selected")
    ok('upgrade: old selection kept, 11 new categories added', len(sel) == 31 and all(x in sel for x in NEW), len(sel))
    pg.reload(); pg.wait_for_timeout(300)
    ok('upgrade: categories the player turns off stay off', (ev(pg, "FakeItApp.ACT.cnone(),FakeItApp.P.selected.length") == 0) and (pg.reload() or True) and ev(pg, "FakeItApp.P.selected.length") == 0)
    b.close()

print('\n%d checks, %d failed' % (len(res), sum(1 for _, x in res if not x)))
print('JS errors:', errs)
