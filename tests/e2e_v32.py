# Browser checks for the v3.2 update: new home, mascot moods, presets, settings, gameplay extras.
# Needs: cd src/www && python3 -m http.server 8765
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8765/index.html'
res = []; errs = []
def ok(name, cond, extra=''):
    res.append((name, bool(cond))); print(('  ok  ' if cond else 'FAIL  ') + name + ('' if cond else '  ' + str(extra)))
def mk(p, w=390, h=844):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); return b, pg
ev = lambda pg, js: pg.evaluate(js)

with sync_playwright() as p:
    b, pg = mk(p); pg.goto(URL); pg.wait_for_timeout(400)
    # ---------- fresh home ----------
    ok('home: speech bubble says hi', pg.inner_text('#bub').strip() == 'Tap me!')
    ok('home: mascot waves on arrival', ev(pg, "!!document.querySelector('#hm .mascot.wave')"))
    ok('home: no quick start without a saved party', ev(pg, "!document.querySelector('[data-a=quick]')"))
    pg.click('[data-a=poke]', force=True); pg.wait_for_timeout(150)
    m1 = ev(pg, "document.querySelector('#hm .mascot').getAttribute('class')")
    ok('home: tapping the mascot changes its mood', 'wink' in m1, m1)
    ok('home: tapping the mascot changes the bubble', pg.inner_text('#bub').strip() != 'Tap me!')
    pg.click('[data-a=poke]', force=True); pg.wait_for_timeout(150)
    ok('home: second tap = different reaction', 'laugh' in ev(pg, "document.querySelector('#hm .mascot').getAttribute('class')"))
    before = ev(pg, "document.querySelector('[data-a=reroll][data-k=\"0\"]').innerHTML")
    pg.click('[data-a=reroll][data-k="0"]', force=True); pg.wait_for_timeout(100)
    ok('home: tapping a character draws a new one', ev(pg, "document.querySelector('[data-a=reroll][data-k=\"0\"]').innerHTML") != before)
    pg.click('[data-a=qlang]'); pg.wait_for_timeout(150)
    ok('home: EN/BG switch flips the UI language', ev(pg, "FakeItApp.P.lang") == 'bg' and 'ИГРАЙ' in pg.inner_text('[data-a=play]'))
    pg.click('[data-a=qlang]'); pg.wait_for_timeout(150)
    pg.click('[data-a=qsound]'); pg.wait_for_timeout(100)
    ok('home: sound button mutes', ev(pg, "FakeItApp.P.sound") is False and ev(pg, "document.querySelector('[data-a=qsound]').getAttribute('aria-pressed')") == 'false')
    pg.click('[data-a=qsound]')
    ok('home: version label', 'v3.2' in pg.inner_text('.ver'))
    ev(pg, "FakeItApp.ACT.back()"); pg.wait_for_timeout(100)
    ok('home: back once shows a toast instead of exiting', 'back again' in (pg.inner_text('.toast') if pg.query_selector('.toast') else ''))

    # ---------- categories ----------
    ev(pg, "FakeItApp.go('categories')"); pg.wait_for_timeout(200)
    ok('categories: everyday preset is on for a fresh install', 'on' in ev(pg, "document.querySelector('[data-a=preset][data-p=everyday]').className"))
    pg.click('[data-a=preset][data-p=kids]'); pg.wait_for_timeout(100)
    sel = ev(pg, "FakeItApp.P.selected")
    ok('categories: Kids preset selects kid categories', 'dinosaurs' in sel and 'celebrities' not in sel and 'on' in ev(pg, "document.querySelector('[data-a=preset][data-p=kids]').className"))
    pg.click('[data-a=preset][data-p=all]'); pg.wait_for_timeout(100)
    ok('categories: Everything preset selects all 73', len(ev(pg, "FakeItApp.P.selected")) == 73)
    ok('categories: tiles show how many words are still new', 'new' in pg.inner_text('#clist .row small'))
    pg.fill('#q', 'zzzz'); pg.wait_for_timeout(100)
    ok('categories: empty search shows the thinking mascot', ev(pg, "!!document.querySelector('#clist .empty .mascot.think')"))
    pg.fill('#q', ''); ev(pg, "FakeItApp.ACT.preset({dataset:{p:'everyday'}})")

    # ---------- settings ----------
    ev(pg, "FakeItApp.go('home',true);FakeItApp.go('settings')"); pg.wait_for_timeout(200)
    ok('settings: grouped into sections', ev(pg, "document.querySelectorAll('h3.sec').length") >= 6)
    ok('settings: 1.5 min discussion option', ev(pg, "!!document.querySelector('[data-k=talkMs][data-v=\"90000\"]')"))
    pg.click('[data-k=size][data-v=l]'); pg.wait_for_timeout(100)
    ok('settings: large text applies', ev(pg, "document.documentElement.dataset.size") == 'l')
    pg.click('[data-k=size][data-v=n]')
    pg.click('[data-k=theme][data-v=auto]'); pg.wait_for_timeout(100)
    ok('settings: auto theme resolves to a real theme', ev(pg, "document.documentElement.dataset.theme") in ('dark', 'light') and ev(pg, "FakeItApp.P.theme") == 'auto')
    pg.click('[data-k=theme][data-v=dark]')
    ok('settings: fair rotation on by default', ev(pg, "FakeItApp.P.fair") is True)
    ev(pg, "FakeItApp.P.used={'food.pizza':1}"); pg.click('[data-a=resetwordsq]'); pg.wait_for_timeout(100); pg.click('[data-a=mok]'); pg.wait_for_timeout(100)
    ok('settings: reset word history', ev(pg, "Object.keys(FakeItApp.P.used).length") == 0)
    ok('settings: about line with version', 'offline' in pg.inner_text('.about'))

    # ---------- lobby ----------
    ev(pg, "FakeItApp.go('home',true);FakeItApp.go('lobby')"); pg.wait_for_timeout(200)
    for i, n in enumerate(['Ana', 'Bo', 'Cvet']): pg.fill('.pin[data-i="%d"]' % i, n)
    pg.click('[data-a=pshuf]'); pg.wait_for_timeout(150)
    ok('lobby: shuffle keeps the same names', sorted(ev(pg, "FakeItApp.P.names")) == ['Ana', 'Bo', 'Cvet'])
    pg.click('[data-a=pclearq]'); pg.wait_for_timeout(100); pg.click('[data-a=mok]'); pg.wait_for_timeout(100)
    ok('lobby: clear names empties every field', ev(pg, "FakeItApp.P.names.every(function(n){return n===''})"))
    ev(pg, "FakeItApp.P.names=['Ana','Bo','Cvet','Dido','Emo','Fani']"); ev(pg, "FakeItApp.go('home',true);FakeItApp.go('lobby')"); pg.wait_for_timeout(150)
    ok('lobby: impostor count chips appear for bigger parties', ev(pg, "!!document.querySelector('.limp [data-k=imp]')"))
    ev(pg, "FakeItApp.ACT.back()"); pg.wait_for_timeout(150)

    # ---------- quick start + round ----------
    ok('home: quick start appears with a saved party', ev(pg, "!!document.querySelector('[data-a=quick]')"))
    pg.click('[data-a=quick]'); pg.wait_for_timeout(250)
    ok('quick start jumps straight to the cards', ev(pg, "FakeItApp.phase") == 'reveal')
    ok('reveal: progress dots, one per player', ev(pg, "document.querySelectorAll('.rv .dots i').length") == 6)
    for i in range(6): ev(pg, "FakeItApp.ACT.tap();FakeItApp.ACT.hide()"); pg.wait_for_timeout(30)
    ok('ready: mascot shows up', ev(pg, "!!document.querySelector('.rdm .mascot')"))
    ev(pg, "FakeItApp.ACT.starttalk()"); pg.wait_for_timeout(300)
    ok('discussion: thinking mascot while the clock runs', ev(pg, "!!document.querySelector('#dm .mascot.think')"))
    pg.click('[data-a=askq]'); pg.wait_for_timeout(80)
    q1 = pg.inner_text('#qtxt'); pg.click('[data-a=askq]'); pg.wait_for_timeout(80)
    ok('discussion: question helper gives prompts', q1 != 'Stuck? Get a question' and pg.inner_text('#qtxt') != q1)
    pg.click('#clk'); pg.wait_for_timeout(250)
    ok('discussion: tapping the clock pauses', ev(pg, "FakeItApp.G.clock.running()") is False)
    ok('discussion: mascot sleeps while paused', ev(pg, "!!document.querySelector('#dm .mascot.sleep')"))
    pg.keyboard.press(' '); pg.wait_for_timeout(200)
    ok('discussion: space bar resumes', ev(pg, "FakeItApp.G.clock.running()") is True)
    ev(pg, "FakeItApp.ACT.tovote()"); pg.wait_for_timeout(150)
    ok('voting: progress dots', ev(pg, "document.querySelectorAll('.dots.big i').length") == 6)
    imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    for v in range(6):
        ev(pg, "FakeItApp.ACT.vimin()"); pg.wait_for_timeout(30)
        tgt = imp if v != imp else (imp + 1) % 6
        if v == 0:
            pg.click('[data-a=vpick][data-k="%d"]' % tgt); pg.wait_for_timeout(50)
            ok('voting: lock button names the pick', ev(pg, "FakeItApp.G.players[%d]" % tgt).lower() in pg.inner_text('[data-a=vlock]').lower())
            pg.click('[data-a=vlock]')
        else:
            ev(pg, "(function(){FakeItApp.ACT.vpick(document.querySelector('[data-a=vpick][data-k=\"%d\"]'));FakeItApp.ACT.vlock()})()" % tgt)
        pg.wait_for_timeout(40)
    pg.wait_for_timeout(300); ev(pg, "FakeItApp.ACT.accnext()"); pg.wait_for_timeout(200)
    ok('final chance: nervous mascot', ev(pg, "!!document.querySelector('.fgm .mascot.nervous')"))
    word = ev(pg, "FakeItApp.G.round.word"); k = ev(pg, "FakeItApp.G.round.choices.indexOf(FakeItApp.G.round.word)")
    ev(pg, "(function(){FakeItApp.ACT.gpick(document.querySelector('[data-a=gpick][data-k=\"%d\"]'));FakeItApp.ACT.glock()})()" % ((k + 1) % 4))
    pg.wait_for_timeout(300); ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(300)
    txt = pg.inner_text('#res')
    ok('results: who spotted the faker', 'Spotted the faker' in txt)
    ok('results: confetti in the win banner', ev(pg, "document.querySelectorAll('.win .confetti i').length") == 26)
    ok('results: crown on the scoreboard leader', ev(pg, "!!document.querySelector('#board .kv.lead svg')"))
    ok('results: share button', ev(pg, "!!document.querySelector('[data-a=share]')"))
    first_imp = ev(pg, "FakeItApp.G.round.impostors.slice()")
    same = 0
    for r in range(12):
        ev(pg, "FakeItApp.ACT.again()"); pg.wait_for_timeout(30)
        cur = ev(pg, "FakeItApp.G.round.impostors.slice()")
        if cur == first_imp: same += 1
        first_imp = cur
        ev(pg, "(function(){var A=FakeItApp.ACT;FakeItApp.go('ready',true);A.starttalk();A.tovote();A.vend();A.accnext();})()"); pg.wait_for_timeout(30)
    ok('fair rotation: nobody is impostor twice in a row (12 rounds)', same == 0, same)
    ok('round counter goes up', ev(pg, "FakeItApp.G.roundNo") == 13, ev(pg, "FakeItApp.G.roundNo"))

    # ---------- landscape guard ----------
    pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(100)
    ok('landscape phone: rotate overlay', 'upright' in ev(pg, "getComputedStyle(document.body,'::after').content"))
    b.close()

    # ---------- Bulgarian + small screen ----------
    b, pg = mk(p, 320, 568); pg.goto(URL); ev(pg, "localStorage.setItem('fakeit-v2',JSON.stringify({lang:'bg',names:['Ана','Боби','Цвети']}))"); pg.reload(); pg.wait_for_timeout(400)
    ok('BG small screen: home fits without scrolling', ev(pg, "document.querySelector('.home').scrollHeight<=innerHeight+2"), ev(pg, "document.querySelector('.home').scrollHeight"))
    ok('BG: quick start label', 'БЪРЗ' in pg.inner_text('[data-a=quick]').upper())
    b.close()

fails = [n for n, c in res if not c]
print('\n%d checks, %d failed' % (len(res), len(fails))); print('JS errors:', errs)
if fails or errs: raise SystemExit(1)
