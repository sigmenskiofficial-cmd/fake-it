# Browser checks for V4: hint levels, game modes, twists, special votes, elimination, rounds per party.
# Needs: cd src/www && python3 -m http.server 8765
from playwright.sync_api import sync_playwright
URL = 'http://localhost:8765/index.html'
res = []; errs = []
def ok(name, cond, extra=''):
    res.append((name, bool(cond))); print(('  ok  ' if cond else 'FAIL  ') + name + ('' if cond else '  ' + str(extra)))
ev = lambda pg, js: pg.evaluate(js)

def fresh(p, names, extra='{}'):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); ev(pg, "localStorage.setItem('fakeit-v2', JSON.stringify(Object.assign({names:%s}, %s)))" % (names, extra)); pg.reload(); pg.wait_for_timeout(300)
    return b, pg

def deal(pg):  # start from home with the saved party, every player looks at the card
    ev(pg, "FakeItApp.ACT.quick()"); pg.wait_for_timeout(120)
    faces = []
    for i in range(ev(pg, "FakeItApp.G.players.length")):
        ev(pg, "FakeItApp.ACT.tap()"); pg.wait_for_timeout(20); faces.append(pg.inner_text('#face')); ev(pg, "FakeItApp.ACT.hide()"); pg.wait_for_timeout(20)
    return faces

def vote_all(pg, target_fn):
    n = ev(pg, "FakeItApp.G.players.length")
    for _ in range(n):
        i = ev(pg, "(function(){var G=FakeItApp.G;for(var k=0;k<G.players.length;k++)if(G.ballots[k]===null&&(G.out||[]).indexOf(k)<0)return k;return -1})()")
        if i < 0: break
        ev(pg, "FakeItApp.ACT.vimin()"); pg.wait_for_timeout(15)
        tgt = target_fn(i)
        ev(pg, "(function(){FakeItApp.ACT.vpick({dataset:{k:'%d'}});FakeItApp.ACT.vlock()})()" % tgt); pg.wait_for_timeout(15)
    pg.wait_for_timeout(150)

N6 = "['Ana','Bo','Cvet','Dido','Emo','Fani']"
with sync_playwright() as p:
    # ---------- mode picker ----------
    b, pg = fresh(p, "['Ana','Bo','Cvet']")
    ok('home shows the mode pill', 'Classic' in pg.inner_text('.home .mpill'))
    ev(pg, "FakeItApp.ACT['to-modes']()"); pg.wait_for_timeout(150)
    ok('modes screen lists 8 modes', ev(pg, "document.querySelectorAll('.mcard').length") == 8)
    ok('Double Trouble is locked for 3 players', 'off' in ev(pg, "document.querySelector('[data-m=double]').className"))
    pg.click('[data-m=double]'); pg.wait_for_timeout(100)
    ok('locked mode explains why', 'Needs 5+' in (pg.inner_text('.toast') if pg.query_selector('.toast') else ''))
    pg.click('[data-m=mystery]'); pg.wait_for_timeout(100)
    ok('Mystery Twist needs 4 players (3 here)', ev(pg, "FakeItApp.P.mode") != 'mystery')
    pg.click('[data-m=wrongq]'); pg.wait_for_timeout(100)
    ok('selecting a mode shows its rules', ev(pg, "FakeItApp.P.mode") == 'wrongq' and 'different question' in pg.inner_text('.mopts'))
    pg.click('[data-k=roundsGoal][data-v="3"]'); pg.wait_for_timeout(50)
    pg.click('[data-a=savesetup]'); pg.wait_for_timeout(80)
    ok('setup can be saved', ev(pg, "FakeItApp.P.setups.length") == 1)
    pg.click('[data-a=modesdone]'); pg.wait_for_timeout(100)
    ok('back on home with the new mode', ev(pg, "FakeItApp.phase") == 'home' and 'Wrong Question' in pg.inner_text('.home .mpill'))

    # ---------- Wrong Question ----------
    faces = deal(pg)
    imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    ok('wrong question: every card says YOUR QUESTION', all('YOUR QUESTION' in f for f in faces), faces)
    ok('wrong question: no card says impostor', not any('IMPOSTOR' in f for f in faces))
    ok('wrong question: the odd player has a different question', faces[imp] != faces[(imp + 1) % 3])
    ev(pg, "FakeItApp.ACT.starttalk()"); pg.wait_for_timeout(150)
    ok('wrong question: discussion tells everyone to answer', 'answers their question' in pg.inner_text('.talk'))
    ev(pg, "FakeItApp.ACT.tovote()"); pg.wait_for_timeout(100)
    vote_all(pg, lambda i: imp if i != imp else (imp + 1) % 3)
    ev(pg, "FakeItApp.ACT.accnext()"); pg.wait_for_timeout(300); ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(200)
    t = pg.inner_text('#res')
    ok('wrong question: no final chance, straight to results', ev(pg, "FakeItApp.phase") == 'results')
    ok('wrong question: both questions revealed', 'The question was' in t and 'The odd question' in t)
    # rounds goal 3
    for _ in range(2):
        ev(pg, "FakeItApp.ACT.again()"); pg.wait_for_timeout(50)
        ev(pg, "(function(){var A=FakeItApp.ACT;FakeItApp.go('ready',true);A.starttalk();A.tovote();A.vend();A.accnext();})()"); pg.wait_for_timeout(150)
    ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(150)
    ok('3-round party ends with final standings', 'party over after 3 rounds' in pg.inner_text('#res').lower() and ev(pg, "!!document.querySelector('[data-a=newparty]')"))
    b.close()

    # ---------- hint levels ----------
    b, pg = fresh(p, "['Ana','Bo','Cvet']", "{hint:'expert'}")
    faces = deal(pg); imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    ok('expert: impostor gets no hint and no category', 'No hint' in faces[imp] and 'Category' not in faces[imp], faces[imp])
    b.close()
    b, pg = fresh(p, "['Ana','Bo','Cvet']", "{hint:'hard'}")
    faces = deal(pg); imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    ok('hard: one clue, category hidden', 'Category' not in faces[imp] and ev(pg, "FakeItApp.G.round.hint.tags.length") == 1, faces[imp])
    b.close()
    b, pg = fresh(p, "['Ana','Bo','Cvet']", "{hint:'normal'}")
    faces = deal(pg); imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    tag = ev(pg, "(function(){var h=FakeItApp.G.round.hint;return h.tags.map(function(k){return FAKEIT_HINTS.vocab[k][0]}).join('|')})()")
    ok('normal: one clue from the tag list + category', 'Category' in faces[imp] and tag and tag.split('|')[0].lower() in faces[imp].lower(), (tag, faces[imp]))
    ok('normal: the clue never contains the word', ev(pg, "FakeItApp.G.round.word").lower() not in faces[imp].lower().split('your hint')[-1].split('category')[0])
    b.close()

    # ---------- Blind ----------
    b, pg = fresh(p, "['Ana','Bo','Cvet']", "{mode:'blind', blindCat:true}")
    faces = deal(pg); imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    ok('blind: impostor card has no clue, shows category', 'No hint' in faces[imp] or 'Something from' in faces[imp], faces[imp])
    b.close()

    # ---------- Double Trouble with elimination ----------
    b, pg = fresh(p, N6, "{mode:'double', elim:true, impKnow:true, imp:2}")
    faces = deal(pg); imps = ev(pg, "FakeItApp.G.round.impostors")
    ok('double: two impostors for 6 players', len(imps) == 2, imps)
    ok('double: impostors see their partner', all('partner' in faces[i].lower() for i in imps), [faces[i] for i in imps])
    ev(pg, "FakeItApp.ACT.starttalk()"); ev(pg, "FakeItApp.ACT.tovote()"); pg.wait_for_timeout(80)
    vote_all(pg, lambda i: imps[0] if i != imps[0] else imps[1])
    ev(pg, "FakeItApp.ACT.accnext()"); pg.wait_for_timeout(150)
    ok('double: catching one impostor starts another vote', ev(pg, "FakeItApp.phase") == 'voting' and ev(pg, "FakeItApp.G.out.length") == 1)
    ok('double: the caught player cannot vote or be voted', ev(pg, "FakeItApp.G.ballots[%d]" % imps[0]) == -1)
    vote_all(pg, lambda i: imps[1] if i != imps[1] else [x for x in range(6) if x not in imps][0])
    ev(pg, "FakeItApp.ACT.accnext()"); pg.wait_for_timeout(300); ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(150)
    ok('double: all impostors caught = civilians win', ev(pg, "FakeItApp.G.outcome.reason") == 'all-caught' and 'Every impostor got caught' in pg.inner_text('#res'))
    b.close()

    # ---------- Mystery Twist ----------
    b, pg = fresh(p, N6, "{mode:'mystery', twistFreq:'high'}")
    seen = set(); got_nobody = False
    for k in range(60):
        ev(pg, "FakeItApp.go('home',true)"); ev(pg, "FakeItApp.ACT.quick()"); pg.wait_for_timeout(15)
        tw = ev(pg, "FakeItApp.G.round.twist"); seen.add(tw)
        if tw == 'nobody' and not got_nobody:
            got_nobody = True
            ok('mystery: "nobody is faking" round has no impostor', ev(pg, "FakeItApp.G.round.impostors.length") == 0)
            for i in range(6): ev(pg, "FakeItApp.ACT.tap();FakeItApp.ACT.hide()")
            ev(pg, "FakeItApp.ACT.starttalk()"); ev(pg, "FakeItApp.ACT.tovote()"); ev(pg, "FakeItApp.ACT.vimin()"); pg.wait_for_timeout(80)
            ok('mystery: special vote options are shown', ev(pg, "document.querySelectorAll('.opt.vs').length") == 2)
            ev(pg, "FakeItApp.ACT.vimin()")
            vote_all(pg, lambda i: -2)
            ev(pg, "FakeItApp.ACT.accnext()"); pg.wait_for_timeout(300); ev(pg, "document.getElementById('res').click()"); pg.wait_for_timeout(150)
            tx = pg.inner_text('#res')
            ok('mystery: voting "nobody" in a nobody round wins and reveals the twist', ev(pg, "FakeItApp.G.outcome.reason") == 'nobody-spotted' and 'Nobody Is Faking' in tx, tx[:300])
    ok('mystery: several different twists appear', len(seen - {None}) >= 5, seen)
    b.close()

    # ---------- Chaos + Sudden ----------
    b, pg = fresh(p, N6, "{mode:'chaos'}")
    deal(pg); ev(pg, "FakeItApp.ACT.starttalk()"); pg.wait_for_timeout(150)
    ok('chaos: a public rule is announced', ev(pg, "!!document.querySelector('#rule')") and ev(pg, "FakeItApp.G.round.session") == 'chaos')
    b.close()
    b, pg = fresh(p, N6, "{mode:'sudden'}")
    deal(pg); ev(pg, "FakeItApp.ACT.starttalk()"); pg.wait_for_timeout(150)
    ok('sudden death: 45-second discussion', pg.inner_text('#clk').strip() in ('0:45', '0:44'), pg.inner_text('#clk'))
    b.close()

    # ---------- Bulgarian copy ----------
    b, pg = fresh(p, "['Ана','Боби','Цвети']", "{lang:'bg'}")
    faces = deal(pg); imp = ev(pg, "FakeItApp.G.round.impostors[0]")
    ok('BG: impostor card says ИМПОСТЪРЪТ', 'ИМПОСТЪРЪТ' in faces[imp].upper(), faces[imp])
    ok('BG: no "самозванец" anywhere on screen', 'самозван' not in faces[imp].lower())
    b.close()

    # ---------- saved groups, specialist preset ----------
    b, pg = fresh(p, "['Ana','Bo','Cvet','Dido']")
    ev(pg, "FakeItApp.go('lobby')"); pg.wait_for_timeout(150)
    pg.click('[data-a=savegroup]'); pg.wait_for_timeout(100)
    ok('lobby: group saved', ev(pg, "FakeItApp.P.groups.length") == 1)
    ev(pg, "FakeItApp.P.names=['X','Y','Z']"); ev(pg, "FakeItApp.go('home',true);FakeItApp.go('lobby')"); pg.wait_for_timeout(100)
    pg.click('[data-a=loadgroup]'); pg.wait_for_timeout(100)
    ok('lobby: loading a group restores the names', ev(pg, "FakeItApp.P.names.join(',')") == 'Ana,Bo,Cvet,Dido')
    pg.click('[data-a=delgroupq]'); pg.wait_for_timeout(100)
    ok('lobby: deleting a group asks first', ev(pg, "!!document.querySelector('.modal')") and ev(pg, "FakeItApp.P.groups.length") == 1)
    pg.click('[data-a=mok]'); pg.wait_for_timeout(100)
    ok('lobby: group deleted after confirming', ev(pg, "FakeItApp.P.groups.length") == 0)
    ev(pg, "FakeItApp.go('categories')"); pg.wait_for_timeout(100); pg.click('[data-a=preset][data-p=nerd]'); pg.wait_for_timeout(80)
    ok('categories: Specialist pick', 'science' in ev(pg, "FakeItApp.P.selected") and 'food' not in ev(pg, "FakeItApp.P.selected"))
    b.close()

fails = [n for n, c in res if not c]
print('\n%d checks, %d failed' % (len(res), len(fails))); print('JS errors:', errs)
if fails or errs: raise SystemExit(1)
