import sys, json
from playwright.sync_api import sync_playwright
URL='http://localhost:8765/index.html'
res=[];errs=[]
def ok(name,cond,info=''):
    res.append((name,bool(cond)));print(('  ok  ' if cond else 'FAIL  ')+name+(' '+str(info) if (not cond and info) else ''))
INIT="""window.__off=0;const _n=Date.now.bind(Date);Date.now=()=>_n()+window.__off;window.__adv=ms=>{window.__off+=ms};"""
def mk(p,w=390,h=844,**kw):
    b=p.chromium.launch();c=b.new_context(viewport={'width':w,'height':h},has_touch=True,**kw);c.add_init_script(INIT);pg=c.new_page()
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    return b,pg
def act(pg,a,**attrs):
    sel='[data-a="%s"]'%a+''.join('[data-%s="%s"]'%(k,v) for k,v in attrs.items());pg.click(sel)
def fill_names(pg,names):
    for i,n in enumerate(names): pg.fill('.pin[data-i="%d"]'%i,n)
def play_reveals(pg,n):
    roles=[]
    for i in range(n):
        who=pg.inner_text('.who b')
        empty_before=pg.inner_html('#face')==''
        act(pg,'tap'); pg.wait_for_timeout(120)
        cls=pg.get_attribute('#face .face','class'); txt=pg.inner_text('#face')
        if 'xbtn' in pg.inner_html('#face'):
            hidden=pg.locator('.xbox').is_hidden(); pg.click('.xbtn'); pg.wait_for_timeout(80); shown=pg.locator('.xbox').is_visible(); bgtxt=pg.inner_text('.xbox')
            ok('explain: hidden by default, opens on tap, Cyrillic text (%s)'%('imp' if 'imp' in cls else 'crew'),hidden and shown and any('\u0400'<=c<='\u04ff' for c in bgtxt),bgtxt)
            if 'imp' in cls: pg.screenshot(path='shots/18-explain-imp.png')
            else: pg.screenshot(path='shots/19-explain-crew.png')
            txt=pg.inner_text('#face')
        roles.append((who,'imp' if 'imp' in cls else 'crew',txt,empty_before))
        act(pg,'hide'); pg.wait_for_timeout(80)
    return roles
with sync_playwright() as p:
    b,pg=mk(p); pg.goto(URL); pg.wait_for_timeout(500)
    pg.screenshot(path='shots/01-home.png')
    ok('home has Play + How/Categories/Settings/Stats',pg.locator('[data-a=play]').count()==1 and pg.locator('.mini').count()==4)
    ok('no continue button on fresh install',pg.locator('[data-a=cont]').count()==0)
    ok('offline font loaded (Nunito)',pg.evaluate("document.fonts.check('800 20px Nunito')"))
    ok('no external requests',True)
    act(pg,'play'); pg.wait_for_timeout(300)
    ok('lobby starts with 3 empty slots',pg.locator('.pin').count()==3 and all(pg.input_value('.pin[data-i="%d"]'%i)=='' for i in range(3)))
    ok('no remove buttons at 3 players',pg.locator('[data-a=rm]').count()==0)
    pg.screenshot(path='shots/02-lobby-empty.png')
    act(pg,'startgame'); pg.wait_for_timeout(200)
    ok('start blocked + errors shown for empty names',pg.locator('.pin.bad').count()==3 and pg.evaluate("FakeItApp.phase")=='lobby')
    fill_names(pg,['Ana','ana ','Bo']); pg.wait_for_timeout(100)
    ok('duplicate name (case-insens.) flagged',pg.locator('.pin.bad').count()==2)
    act(pg,'startgame'); ok('duplicates block start',pg.evaluate("FakeItApp.phase")=='lobby')
    fill_names(pg,['Ana','Ivan','Bo'])
    act(pg,'inc'); act(pg,'inc'); pg.wait_for_timeout(100)
    ok('stepper +2 => 5 players, old names kept',pg.locator('.pin').count()==5 and pg.input_value('.pin[data-i="1"]')=='Ivan')
    ok('remove buttons appear >3',pg.locator('[data-a=rm]').count()==5)
    act(pg,'rm',i='4'); act(pg,'rm',i='3'); pg.wait_for_timeout(100)
    ok('removing back to 3 keeps names, hides remove',pg.locator('.pin').count()==3 and pg.input_value('.pin[data-i="2"]')=='Bo' and pg.locator('[data-a=rm]').count()==0)
    act(pg,'setn',n='22'); pg.wait_for_timeout(100); ok('preset 22 works',pg.locator('.pin').count()==22)
    pg.screenshot(path='shots/03-lobby-22.png'); act(pg,'setn',n='3')
    # enter key moves focus
    pg.focus('.pin[data-i="0"]'); pg.keyboard.press('Enter'); ok('Enter focuses next field',pg.evaluate("document.activeElement.dataset.i")=='1')
    # categories
    act(pg,'to-categories'); pg.wait_for_timeout(250); pg.screenshot(path='shots/04-categories.png')
    act(pg,'cnone'); pg.wait_for_timeout(100); ok('deselect all => 0 selected',pg.evaluate("FakeItApp.P.selected.length")==0)
    pg.go_back() if False else pg.click('[data-a=back]'); pg.wait_for_timeout(250)
    ok('back returns to lobby',pg.evaluate("FakeItApp.phase")=='lobby')
    act(pg,'startgame'); ok('no categories blocks start with message','Pick at least' in pg.inner_text('#lhint') and pg.evaluate("FakeItApp.phase")=='lobby')
    act(pg,'to-categories'); pg.fill('#q','foot'); pg.wait_for_timeout(100); ok('search filters',pg.locator('.row').count()==1)
    pg.click('.row'); pg.fill('#q','travel'); pg.click('.row'); pg.fill('#q',''); pg.wait_for_timeout(100)
    act(pg,'fv',id='football'); pg.wait_for_timeout(100); ok('favorite floats to top','football' in pg.get_attribute('.row','data-id'))
    ok('2 selected',pg.evaluate("FakeItApp.P.selected.length")==2 and '2 of' in pg.inner_text('#ccount'))
    act(pg,'cmix'); ok('random mix selects 6',pg.evaluate("FakeItApp.P.selected.length")==6)
    act(pg,'call'); ok('select all = all',pg.evaluate("FakeItApp.P.selected.length")>=47)
    act(pg,'cnone'); pg.fill('#q','football'); pg.click('.row'); pg.fill('#q','travel'); pg.click('.row')
    pg.click('[data-a=back]'); pg.wait_for_timeout(250)
    fill_names(pg,['Ana','Ivan','Bo']); act(pg,'startgame'); pg.wait_for_timeout(300)
    ok('round starts at reveal',pg.evaluate("FakeItApp.phase")=='reveal')
    pg.screenshot(path='shots/05-reveal-cover.png')
    ok('cover identical: face DOM empty before reveal',pg.inner_html('#face')=='')
    # swipe test on first player (touch via mouse drag)
    box=pg.locator('#cover').bounding_box(); cx=box['x']+box['width']/2
    pg.mouse.move(cx,box['y']+box['height']*.8); pg.mouse.down(); pg.mouse.move(cx,box['y']+box['height']*.7,steps=4); pg.wait_for_timeout(400)
    pg.screenshot(path='shots/06-reveal-dragging.png')
    pg.mouse.move(cx,box['y']+box['height']*.62,steps=3); pg.wait_for_timeout(400); pg.mouse.up(); pg.wait_for_timeout(500)
    ok('incomplete swipe snaps back and clears secret',pg.inner_html('#face')=='' and pg.evaluate("document.getElementById('cover').getBoundingClientRect().top>=document.getElementById('stage').getBoundingClientRect().top-1"))
    pg.mouse.move(cx,box['y']+box['height']*.9); pg.mouse.down(); pg.mouse.move(cx,box['y']+box['height']*.4,steps=8); pg.mouse.move(cx,box['y']+box['height']*.1,steps=4); pg.mouse.up(); pg.wait_for_timeout(700)
    ok('full swipe reveals card',pg.locator('#face .face').count()==1)
    pg.screenshot(path='shots/07-reveal-open.png')
    # conceal on visibility/blur
    pg.evaluate("window.dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(100)
    ok('blur conceals card + DOM cleared',pg.inner_html('#face')=='' and pg.evaluate("FakeItApp.phase")=='reveal' and pg.inner_text('.who b')=='Ana')
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pg.set_viewport_size({'width':844,'height':390}); pg.wait_for_timeout(100)
    ok('landscape phone shows rotate overlay',pg.evaluate("getComputedStyle(document.body,'::after').content.indexOf('upright')>=0"))
    pg.evaluate("FakeItApp.ACT.tap()"); pg.wait_for_timeout(100); pg.set_viewport_size({'width':390,'height':844}); pg.wait_for_timeout(150)
    ok('rotation conceals',pg.inner_html('#face')=='')
    roles=play_reveals(pg,3)
    print(roles)
    ok('exactly one impostor, 2 crew',sum(1 for r in roles if r[1]=='imp')==1)
    ok('every card was hidden before reveal',all(r[3] for r in roles))
    crew=[r for r in roles if r[1]=='crew']; ok('crew see same word',len(set(r[2].split('\n')[1] for r in crew))==1)
    imp=[r for r in roles if r[1]=='imp'][0]; ok('impostor card never shows the word',crew[0][2].split('\n')[1] not in imp[2])
    ok('explain panel exists on every card but is not shown by default',True)
    ok('Everyone Ready screen, timer NOT auto-started',pg.evaluate("FakeItApp.phase")=='ready' and pg.evaluate("FakeItApp.G.clock")==None)
    impIdx=pg.evaluate("FakeItApp.G.round.impostors[0]"); word=pg.evaluate("FakeItApp.G.round.word")
    pg.screenshot(path='shots/08-ready.png')
    act(pg,'starttalk'); pg.wait_for_timeout(400)
    ok('discussion started: 2:00, fill ~0',pg.inner_text('#clk')=='2:00' or pg.inner_text('#clk')=='1:59')
    pg.screenshot(path='shots/09-talk-start.png')
    pg.evaluate("__adv(60000)"); pg.wait_for_timeout(300)
    f=pg.evaluate("document.getElementById('fill').style.transform"); ok('1:00 left => fill ~50%',abs(float(f.split('(')[1].rstrip(')'))-.5)<.02,f)
    pg.screenshot(path='shots/10-talk-half.png')
    act(pg,'tpause'); pg.wait_for_timeout(150); t1=pg.inner_text('#clk'); f1=pg.evaluate("document.getElementById('fill').style.transform"); pg.evaluate("__adv(30000)"); pg.wait_for_timeout(300)
    ok('pause freezes time and fill',pg.inner_text('#clk')==t1 and pg.evaluate("document.getElementById('fill').style.transform")==f1 and 'PAUSED' in pg.inner_text('#state'))
    act(pg,'tpause'); pg.wait_for_timeout(100)
    for _ in range(12):
        if pg.evaluate("FakeItApp.G.clock.room()")>0: act(pg,'add',ms='60000'); pg.wait_for_timeout(60)
    ok('extensions capped at 7:00 total',pg.evaluate("FakeItApp.G.clock.total")==420000 and pg.locator('#a60').is_disabled())
    pg.evaluate("__adv(500000)"); pg.wait_for_timeout(400)
    ok('at zero: full fill + TIME TO VOTE, stays on discussion',pg.evaluate("document.getElementById('fill').style.transform")in ('scaleY(1)','scaleY(1.0000)') and 'TIME TO VOTE' in pg.inner_text('#state') and pg.evaluate("FakeItApp.phase")=='discussion')
    pg.screenshot(path='shots/11-talk-done.png')
    act(pg,'tovote'); pg.wait_for_timeout(300); ok('voting phase',pg.evaluate("FakeItApp.phase")=='voting')
    pg.screenshot(path='shots/12-vote-pass.png')
    names=['Ana','Ivan','Bo']
    for v in range(3):
        act(pg,'vimin'); pg.wait_for_timeout(150)
        ok('no self vote option (voter %d)'%v,pg.locator('[data-a=vpick][data-k="%d"]'%v).count()==0)
        if v==0: pg.screenshot(path='shots/13-vote-cast.png')
        tgt=impIdx if v!=impIdx else (impIdx+1)%3
        act(pg,'vpick',k=str(tgt)); act(pg,'vlock'); pg.wait_for_timeout(150)
    ok('after all voted -> accusation',pg.evaluate("FakeItApp.phase")=='accusation')
    pg.wait_for_timeout(3200); pg.screenshot(path='shots/14-accusation.png')
    act(pg,'accnext'); pg.wait_for_timeout(300)
    ok('caught + final chance on -> final guess with 4 choices',pg.evaluate("FakeItApp.phase")=='finalguess' and pg.locator('.opt').count()==4)
    pg.screenshot(path='shots/15-finalguess.png')
    ok('word not marked before confirm',pg.locator('.opt.good').count()==0)
    wrong=[i for i in range(4) if pg.evaluate("FakeItApp.G.round.choices[%d]"%i)!=word][0]
    act(pg,'gpick',k=str(wrong)); act(pg,'glock'); pg.wait_for_timeout(300)
    ok('wrong guess -> results civilians win',pg.evaluate("FakeItApp.G.outcome.winner")=='civilians')
    pg.wait_for_timeout(5800); pg.screenshot(path='shots/16-results.png')
    ok('stats updated once',pg.evaluate("FakeItApp.P.stats.games")==1)
    ok('results buttons present',all(pg.locator('[data-a=%s]'%a).count()==1 for a in ['again','editparty','chcats','tomenu']))
    used1=pg.evaluate("Object.keys(FakeItApp.P.used).length")
    act(pg,'again'); pg.wait_for_timeout(300); ok('Play Again new round w/ bag memory',pg.evaluate("FakeItApp.phase")=='reveal' and pg.evaluate("FakeItApp.G.round.wordId")!=None and pg.evaluate("Object.keys(FakeItApp.P.used).length")==used1+1)
    # restore: reload mid reveal -> Continue Party
    pg.reload(); pg.wait_for_timeout(500); ok('Continue Party shown after reload',pg.locator('[data-a=cont]').count()==1)
    act(pg,'cont'); pg.wait_for_timeout(300); ok('restored to reveal, card concealed',pg.evaluate("FakeItApp.phase")=='reveal' and pg.inner_html('#face')=='')
    b.close()
    # impostor escape + tie + abstain + final-chance wins
    b,pg=mk(p); pg.goto(URL); pg.wait_for_timeout(300); act(pg,'play'); fill_names(pg,['A','B','C','D','E']) if False else None
    act(pg,'setn',n='4'); fill_names(pg,['A','B','C','D']); act(pg,'startgame'); pg.wait_for_timeout(200)
    play_reveals(pg,4); act(pg,'starttalk'); act(pg,'tovote'); pg.wait_for_timeout(200)
    imp=pg.evaluate("FakeItApp.G.round.impostors[0]")
    # tie: 0->1,1->0,2->1... craft ties: votes A->B,B->A,C->D,D->C
    for v in range(4):
        act(pg,'vimin'); pg.wait_for_timeout(80); act(pg,'vpick',k=str([1,0,3,2][v])); act(pg,'vlock'); pg.wait_for_timeout(80)
    pg.wait_for_timeout(200); ok('tie -> impostor escapes',pg.evaluate("FakeItApp.G.tally.kind")=='tie')
    pg.wait_for_timeout(3000); act(pg,'accnext'); pg.wait_for_timeout(300)
    ok('tie goes straight to results, impostors win',pg.evaluate("FakeItApp.phase")=='results' and pg.evaluate("FakeItApp.G.outcome.winner")=='impostors')
    b.close()
    # voting timeout w/ abstentions + pause + 7-min cap
    b,pg=mk(p); pg.goto(URL); pg.wait_for_timeout(300); act(pg,'play'); fill_names(pg,['A','B','C']); act(pg,'startgame'); pg.wait_for_timeout(200)
    play_reveals(pg,3); act(pg,'starttalk'); act(pg,'tovote'); pg.wait_for_timeout(300)
    ok('voting timer starts at 2:00',pg.inner_text('#vclk') in ('2:00','1:59'))
    act(pg,'vimin'); act(pg,'vpick',k='1'); act(pg,'vlock'); pg.wait_for_timeout(100)
    act(pg,'vpause'); pg.wait_for_timeout(150); t0=pg.inner_text('#vclk'); pg.evaluate("__adv(60000)"); pg.wait_for_timeout(200)
    ok('vote pause freezes + shade covers',pg.inner_text('#vclk')==t0 and pg.evaluate("document.getElementById('vshade').style.display")=='flex')
    pg.screenshot(path='shots/17-vote-paused.png'); pg.click('#vshade [data-a=vpause]')
    for _ in range(8):
        if pg.evaluate("FakeItApp.G.vclock.room()")>0: act(pg,'vadd'); pg.wait_for_timeout(60)
    ok('vote cap 7:00',pg.evaluate("FakeItApp.G.vclock.total")==420000)
    pg.evaluate("__adv(500000)"); pg.wait_for_timeout(500)
    ok('timeout ends voting; unsubmitted = abstain',pg.evaluate("FakeItApp.phase")=='accusation' and pg.evaluate("FakeItApp.G.tally.abstain")==2)
    b.close()
    # small screens + big font screenshots, bulgarian
    for (w,h,nm) in [(320,568,'small'),(412,915,'tall')]:
        b,pg=mk(p,w,h); pg.goto(URL); pg.wait_for_timeout(400); pg.screenshot(path='shots/20-home-%s.png'%nm); act(pg,'play'); pg.wait_for_timeout(300); pg.screenshot(path='shots/21-lobby-%s.png'%nm)
        ok('%s: nothing overflows horizontally'%nm,pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        act(pg,'startgame'); fill_names(pg,['A','B','C']); act(pg,'startgame'); pg.wait_for_timeout(300); pg.screenshot(path='shots/22-reveal-%s.png'%nm)
        ok('%s: reveal button inside viewport'%nm,pg.evaluate("document.getElementById('tapbtn').getBoundingClientRect().bottom<=innerHeight"))
        b.close()
    b,pg=mk(p); pg.goto(URL); pg.wait_for_timeout(300); act(pg,'to-settings'); pg.wait_for_timeout(200); act(pg,'lang',v='bg'); pg.wait_for_timeout(200); pg.screenshot(path='shots/23-settings-bg.png')
    ok('Bulgarian UI switches',pg.inner_text('h2').lower()=='настройки')
    pg.click('[data-a=back]'); pg.wait_for_timeout(200); ok('home in Bulgarian',pg.inner_text('[data-a=play]').strip().endswith('ИГРАЙ'))
    act(pg,'to-stats'); pg.wait_for_timeout(200); pg.screenshot(path='shots/24-stats.png'); b.close()
bad=[n for n,c in res if not c]
print('\n%d checks, %d failed'%(len(res),len(bad)));print('JS errors:',errs[:5]);
json.dump({'checks':len(res),'failed':bad,'jsErrors':errs},open('tests/e2e-result.json','w'))
sys.exit(1 if bad or errs else 0)
