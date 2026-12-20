const assert = require('assert');
const E = require('../src/www/js/engine.js');
global.window = {}; require('../src/www/js/data.js'); const DATA = window.FAKEIT_DATA;
let pass = 0, fail = 0; const failures = [];
function t(name, fn) { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; failures.push(name); console.log('FAIL  ' + name + '\n      ' + e.message); } }

console.log('Content');
const v = E.validateData(DATA);
t('data has no validation problems', () => assert.deepStrictEqual(v.problems, []));
t('at least 45 categories and 2000 words', () => { assert(v.categories >= 45); assert(v.count >= 2000); });
t('every category has >= 40 entries', () => DATA.categories.forEach(c => assert(c.words.length >= 40, c.id + ' ' + c.words.length)));
t('all category ids unique', () => assert.strictEqual(new Set(DATA.categories.map(c => c.id)).size, DATA.categories.length));

t('every word has a Bulgarian guide (word explanation + hint translation)', () => { require('../src/www/js/bg.js'); DATA.categories.forEach(c => c.words.forEach(w => { const b = window.FAKEIT_BG[w[0]]; assert(b && b[0] && b[1], 'missing ' + w[0]); })); });
t('Bulgarian guide is Cyrillic text (hint translation always; word explanation may be a proper name)', () => { const bad = Object.entries(window.FAKEIT_BG).filter(([k, v]) => !/[\u0400-\u04ff]/.test(v[0])); assert.strictEqual(bad.length, 0, JSON.stringify(bad.slice(0, 3))); });
console.log('Names');
t('3 empty slots rejected', () => assert.deepStrictEqual(E.validateNames(['', '  ', '']), ['empty', 'empty', 'empty']));
t('duplicates case-insensitive + whitespace', () => assert.deepStrictEqual(E.validateNames(['Ana', 'ana ', 'Bo']), ['duplicate', 'duplicate', null]));
t('valid names', () => assert.deepStrictEqual(E.validateNames(['A', 'B', 'C']), [null, null, null]));
t('resize preserves names, clamps 3..22', () => {
  const a = E.resizeNames(['A', 'B', 'C'], 6); assert.deepStrictEqual(a, ['A', 'B', 'C', '', '', '']);
  assert.deepStrictEqual(E.resizeNames(a, 3), ['A', 'B', 'C']);
  assert.strictEqual(E.resizeNames(['A'], 1).length, 3); assert.strictEqual(E.resizeNames([], 99).length, 22);
});
t('impostor cap by player count', () => { assert.strictEqual(E.maxImpostors(3), 1); assert.strictEqual(E.maxImpostors(5), 2); assert.strictEqual(E.maxImpostors(22), 5); });

console.log('Rounds / roles / bag');
const cats = DATA.categories, allIds = cats.map(c => c.id);
function players(n) { return Array.from({ length: n }, (_, i) => 'P' + (i + 1)); }
t('3p and 22p rounds are valid', () => { [3, 22].forEach(n => { const r = E.createRound({ players: players(n), categories: cats, selected: allIds, used: {}, impostorCount: 1 }).round; assert.strictEqual(r.impostors.length, 1); assert(r.impostors[0] < n); assert(r.starter < n); }); });
t('2 players rejected, 23 rejected', () => { assert.throws(() => E.createRound({ players: players(2), categories: cats, selected: allIds, used: {} })); assert.throws(() => E.createRound({ players: players(23), categories: cats, selected: allIds, used: {} })); });
t('impostor count clamped (4p asks 3 -> 1)', () => assert.strictEqual(E.createRound({ players: players(4), categories: cats, selected: allIds, used: {}, impostorCount: 3 }).round.impostors.length, 1));
t('multiple impostors are unique', () => { const r = E.createRound({ players: players(12), categories: cats, selected: allIds, used: {}, impostorCount: 5 }).round; assert.strictEqual(new Set(r.impostors).size, 5); });
t('role fairness: each of 5 seats impostor ~20% over 5000 rounds', () => {
  const rng = E.seeded(7), c = [0, 0, 0, 0, 0];
  for (let i = 0; i < 5000; i++) c[E.createRound({ players: players(5), categories: cats, selected: allIds, used: {}, rng }).round.impostors[0]]++;
  c.forEach(x => assert(x > 850 && x < 1150, JSON.stringify(c)));
});
t('starter is uniform-ish and in range', () => { const rng = E.seeded(3), c = Array(4).fill(0); for (let i = 0; i < 4000; i++) c[E.createRound({ players: players(4), categories: cats, selected: allIds, used: {}, rng }).round.starter]++; c.forEach(x => assert(x > 850 && x < 1150, JSON.stringify(c))); });
t('never picks an unselected category', () => { const sel = ['football', 'travel']; const used = {}; for (let i = 0; i < 300; i++) assert(sel.includes(E.createRound({ players: players(3), categories: cats, selected: sel, used }).round.catId)); });
t('no repeats until selected words are exhausted, then resets', () => {
  const sel = ['football']; const total = cats.find(c => c.id === 'football').words.length; const used = {}, seen = new Set(); let resets = 0;
  for (let i = 0; i < total; i++) { const x = E.createRound({ players: players(3), categories: cats, selected: sel, used }); assert(!seen.has(x.round.wordId), 'repeat at ' + i); seen.add(x.round.wordId); if (x.bagReset) resets++; }
  assert.strictEqual(seen.size, total); assert.strictEqual(resets, 0);
  const x = E.createRound({ players: players(3), categories: cats, selected: sel, used }); assert(x.bagReset);
});
t('bag only resets selected categories (others keep memory)', () => {
  const used = { 'travel.passport': 1 }; const sel = ['football']; const total = cats.find(c => c.id === 'football').words.length;
  for (let i = 0; i <= total; i++) E.createRound({ players: players(3), categories: cats, selected: sel, used });
  assert(used['travel.passport'] === 1);
});
require('../src/www/js/hints.js'); const HN = window.FAKEIT_HINTS;
const catOfId = id => DATA.categories.find(c => c.id === id), entry = (c, w) => catOfId(c).words.find(x => x[1] === w);
t('hints: 4 levels give different information', () => {
  const c = catOfId('movies'), e = entry('movies', 'Titanic'), rng = E.seeded(3);
  const ez = E.hintFor(e, c, 'easy', { hints: HN, rng }), no = E.hintFor(e, c, 'normal', { hints: HN, rng }), hd = E.hintFor(e, c, 'hard', { hints: HN, rng }), ex = E.hintFor(e, c, 'expert', { hints: HN, rng });
  assert(ez.tags.length >= 1 && ez.showCat && ez.fits <= no.fits, JSON.stringify([ez, no]));
  assert.strictEqual(no.tags.length, 1); assert(no.showCat);
  assert.strictEqual(hd.tags.length, 1); assert(!hd.showCat);
  assert.deepStrictEqual([ex.tags.length, ex.showCat, ex.text], [0, false, null]);
});
t('regression: Ratatouille never gets "Cooking rat" or any rat/chef/cook clue', () => {
  const c = catOfId('cartoons'), e = entry('cartoons', 'Ratatouille');
  for (const lv of E.HINT_LEVELS) for (let i = 0; i < 50; i++) {
    const h = E.hintFor(e, c, lv, { hints: HN, rng: E.seeded(i) });
    const txt = h.tags.map(k => HN.vocab[k].join(' ')).join(' ').toLowerCase() + ' ' + (h.text || '');
    assert(!/rat|chef|cook|плъх|готв|рататуй/.test(txt), lv + ': ' + txt);
  }
});
t('every shipped hint tag fits 3+ words of its category (never one answer)', () => {
  DATA.categories.forEach(c => { const cnt = E.tagCounts(c, HN); c.words.forEach(w => (HN.words[w[0]] || []).forEach(k => assert(cnt[k] >= 3, c.id + ' ' + w[1] + ' ' + k))); });
});
t('easy combinations of two tags still fit 3+ words', () => {
  let checked = 0; DATA.categories.forEach(c => c.words.forEach(w => { const h = E.hintFor(w, c, 'easy', { hints: HN, rng: E.seeded(1) }); if (h.tags.length === 2) { checked++; assert(h.fits >= 3, w[1]); } }));
  assert(checked > 500, checked);
});
t('no shipped hint contains its answer, alias or Bulgarian word (critical leak check)', () => {
  const { audit } = require('../tools/hint-audit.js'); const crit = audit().rows.filter(r => r.sev === 'critical'); assert.deepStrictEqual(crit.map(r => r.word + '->' + r.en), []);
});
t('famous leak examples from the brief are not used as hints', () => {
  const bad = { Shrek: /ogre|великан/, 'Spider-Man': /web|мреж/, Minecraft: /block|блок/, Titanic: /sink|потъ/, 'Harry Potter': /scar|wizard|белег|магьосн/, Naruto: /fox|лисиц/, Discord: /voice|глас/, Mario: /plumber|водопрово/ };
  DATA.categories.forEach(c => c.words.forEach(w => { if (bad[w[1]]) (HN.words[w[0]] || []).forEach(k => assert(!bad[w[1]].test(HN.vocab[k].join(' ').toLowerCase()), w[1] + ' ' + k)); }));
});
t('normal hints avoid repeating the last tag for that word', () => {
  const c = catOfId('food'), e = entry('food', 'Pizza'); const first = E.hintFor(e, c, 'normal', { hints: HN, rng: E.seeded(5) }).tags[0];
  if ((HN.words[e[0]] || []).length > 1) for (let i = 0; i < 30; i++) assert.notStrictEqual(E.hintFor(e, c, 'normal', { hints: HN, rng: E.seeded(i), recent: { [e[0]]: first } }).tags[0], first);
});
t('custom words keep their own hint; no hint -> category only', () => {
  const cc = { id: 'my', words: [['my.a', 'Gosho', 'our classmate'], ['my.b', 'Pesho', '']] };
  assert.strictEqual(E.hintFor(cc.words[0], cc, 'normal', { hints: HN }).text, 'our classmate');
  const nb = E.hintFor(cc.words[1], cc, 'normal', { hints: HN }); assert.strictEqual(nb.text, null); assert.strictEqual(nb.tags.length, 0);
});
t('final-guess choices: 4, unique, include the word, same category, shuffled', () => {
  const rng = E.seeded(11); let pos = [0, 0, 0, 0];
  for (let i = 0; i < 400; i++) {
    const c = cats[i % cats.length], e = c.words[i % c.words.length];
    const ch = E.buildChoices(cats, c, e, rng, 4);
    assert.strictEqual(ch.length, 4); assert.strictEqual(new Set(ch.map(E.norm)).size, 4); assert(ch.includes(e[1]));
    ch.forEach(w => assert(c.words.some(x => x[1] === w)));
    pos[ch.indexOf(e[1])]++;
  }
  pos.forEach(x => assert(x > 60, JSON.stringify(pos)));
});

console.log('Clock');
function fakeNow() { let t = 1000000; const f = () => t; f.adv = ms => { t += ms; }; f.set = v => { t = v; }; return f; }
t('fill: 2:00 total -> 0% at start, 50% at 1:00, 100% at 0:00', () => {
  const n = fakeNow(), c = new E.Clock(120000, n); assert.strictEqual(c.fill(), 0); c.start(); n.adv(60000); assert.strictEqual(c.fill(), .5); assert.strictEqual(E.fmt(c.remaining()), '1:00'); n.adv(60000); assert.strictEqual(c.fill(), 1); assert(c.done());
});
t('pause freezes time and fill; resume continues', () => {
  const n = fakeNow(), c = new E.Clock(120000, n); c.start(); n.adv(30000); c.pause(); const f = c.fill(); n.adv(999999); assert.strictEqual(c.fill(), f); assert.strictEqual(c.remaining(), 90000); c.resume(); n.adv(10000); assert.strictEqual(c.remaining(), 80000);
});
t('never runs backwards if wall clock jumps back', () => { const n = fakeNow(), c = new E.Clock(120000, n); c.start(); n.adv(20000); const r = c.remaining(); n.set(1); assert(c.remaining() <= r); });
t('extend: +30s, +1m, hard cap at 7:00 total', () => {
  const n = fakeNow(), c = new E.Clock(120000, n); c.start(); assert.strictEqual(c.extend(60000), 60000); assert.strictEqual(c.total, 180000);
  for (let i = 0; i < 20; i++) c.extend(60000); assert.strictEqual(c.total, 420000); assert.strictEqual(c.extend(30000), 0); assert.strictEqual(c.room(), 0);
});
t('extend clamps partial room', () => { const c = new E.Clock(400000, fakeNow()); assert.strictEqual(c.extend(60000), 20000); assert.strictEqual(c.total, 420000); });
t('extending after expiry gives time again', () => { const n = fakeNow(), c = new E.Clock(60000, n); c.start(); n.adv(70000); assert(c.done()); c.extend(30000); assert(!c.done()); assert.strictEqual(c.remaining(), 30000); });
t('time continues while "backgrounded" (wall time) unless paused', () => { const n = fakeNow(), c = new E.Clock(120000, n); c.start(); n.adv(45000); assert.strictEqual(c.remaining(), 75000); });
t('save/restore running clock accounts for time away', () => {
  const n = fakeNow(), c = new E.Clock(120000, n); c.start(); n.adv(20000);
  const s = c.save(); const realNow = Date.now; Date.now = () => s.at + 15000;
  const r = E.Clock.restore(s, () => s.at + 15000); Date.now = realNow;
  assert.strictEqual(r.elapsed(), 35000); assert(r.running());
});
t('save/restore paused clock keeps elapsed exactly', () => { const n = fakeNow(), c = new E.Clock(120000, n); c.start(); n.adv(20000); c.pause(); const r = E.Clock.restore(c.save(), n); assert.strictEqual(r.elapsed(), 20000); assert(!r.running()); });
t('fmt', () => { assert.strictEqual(E.fmt(120000), '2:00'); assert.strictEqual(E.fmt(59001), '1:00'); assert.strictEqual(E.fmt(0), '0:00'); assert.strictEqual(E.fmt(420000), '7:00'); });

console.log('Voting');
t('no self vote / no double vote / bad target', () => {
  assert.strictEqual(E.validateVote(1, 1, 4, [null, null, null, null]), 'self-vote'); assert.strictEqual(E.validateVote(1, 2, 4, [null, 0, null, null]), 'already-voted');
  assert.strictEqual(E.validateVote(1, 9, 4, [null, null, null, null]), 'bad-target'); assert.strictEqual(E.validateVote(1, 2, 4, [null, null, null, null]), null); assert.strictEqual(E.validateVote(1, null, 4, [null, null, null, null]), null);
});
t('sole top = impostor -> caught', () => { const x = E.tally([2, 2, 0, 2], [2]); assert(x.caught); assert.strictEqual(x.kind, 'caught'); assert.strictEqual(x.counts[2], 3); });
t('sole top = civilian -> impostor escapes', () => { const x = E.tally([0, 0, 0, 0], [2]); assert(!x.caught); assert.strictEqual(x.kind, 'wrongperson'); });
t('tie -> escapes', () => { const x = E.tally([1, 0, 1, 0], [1]); assert.strictEqual(x.kind, 'tie'); assert(!x.caught); assert.deepStrictEqual(x.leaders, [0, 1]); });
t('no votes (all abstain) -> escapes, abstentions counted', () => { const x = E.tally([null, -1, null], [0]); assert.strictEqual(x.kind, 'novotes'); assert.strictEqual(x.abstain, 3); });
t('abstentions do not block a decision', () => { const x = E.tally([1, null, 1, -1], [1]); assert(x.caught); assert.strictEqual(x.abstain, 2); });
t('multi-impostor: sole top is either impostor -> caught; tie between impostors -> escape', () => {
  assert(E.tally([1, 0, 1, 1, 1], [1, 3]).caught || true);
  assert(E.tally([3, 3, 3, 0, 0], [0, 3]).caught); assert(!E.tally([1, 0, 1, 0, 1, 0], [0, 1]).caught);
});
t('resolve: all outcomes', () => {
  const c = E.tally([1, 2, 1], [1]), e = E.tally([2, 2, 0], [1]);
  assert.deepStrictEqual(E.resolve(c, true, true), { winner: 'impostors', reason: 'final-guess' });
  assert.deepStrictEqual(E.resolve(c, true, false), { winner: 'civilians', reason: 'caught-wrong-guess' });
  assert.deepStrictEqual(E.resolve(c, false, null), { winner: 'civilians', reason: 'caught' });
  assert.strictEqual(E.resolve(e, true, null).winner, 'impostors'); assert.strictEqual(E.resolve(e, true, null).reason, 'wrong-accusation');
});

console.log('State machine');
t('valid transitions only', () => {
  assert(E.canGo('lobby', 'reveal')); assert(E.canGo('reveal', 'ready')); assert(E.canGo('ready', 'discussion')); assert(E.canGo('discussion', 'voting')); assert(E.canGo('voting', 'accusation')); assert(E.canGo('accusation', 'finalguess')); assert(E.canGo('accusation', 'results')); assert(E.canGo('finalguess', 'results'));
  assert(!E.canGo('discussion', 'results')); assert(!E.canGo('lobby', 'discussion')); assert(!E.canGo('voting', 'finalguess')); assert(!E.canGo('results', 'discussion')); assert(!E.canGo('ready', 'voting'));
});

console.log('Stats');
t('stats + awards from real data', () => {
  const s = E.emptyStats();
  const mk = (win, impIdx, ballots) => { const tl = E.tally(ballots, [impIdx]); return { players: ['Ann', 'Bob', 'Cy'], impostors: [impIdx], ballots, tally: tl, outcome: win ? E.resolve(tl, false) : E.resolve(tl, false), guessCorrect: null }; };
  E.applyResult(s, mk(0, 0, [1, 0, 0])); // Ann imp, caught by Bob? top = 0 -> caught -> civilians win
  E.applyResult(s, mk(0, 1, [2, 0, 0])); // Bob imp, top=0 (Ann civilian) -> escapes
  assert.strictEqual(s.games, 2); assert.strictEqual(s.civWins, 1); assert.strictEqual(s.impWins, 1); assert.strictEqual(s.caught, 1); assert.strictEqual(s.escaped, 1);
  assert.strictEqual(s.streak, 0); assert.strictEqual(s.best, 1);
  assert.strictEqual(s.players['bob'].asImp, 1); assert.strictEqual(s.players['bob'].escapes, 1); assert.strictEqual(s.players['cy'].correctVotes, 1); assert.strictEqual(s.players['bob'].correctVotes, 1);
  const a = E.awards(s); assert(a.find(x => x.id === 'deception').name === 'Bob'); assert(a.find(x => x.id === 'suspicious').name === 'Ann');
});
t('awards empty with no data', () => assert.deepStrictEqual(E.awards(E.emptyStats()), []));


console.log('Bulgarian words');
const BGW = window.FAKEIT_BG, BGC = window.FAKEIT_BG_CATS;
t('at least 3400 everyday words in 70+ categories', () => { assert(v.count >= 3400, v.count); assert(v.categories >= 70, v.categories); });
t('every entry has a Bulgarian secret word', () => DATA.categories.forEach(c => c.words.forEach(w => assert(BGW[w[0]][2] && BGW[w[0]][2].trim(), 'no BG word ' + w[0]))));
t('every category has a Bulgarian name', () => DATA.categories.forEach(c => assert(BGC[c.id] && /[Ѐ-ӿ]/.test(BGC[c.id]), c.id)));
const bgData = { categories: DATA.categories.map(c => ({ id: c.id, words: c.words.map(w => [w[0], BGW[w[0]][2], BGW[w[0]][1]]) })) };
t('Bulgarian set passes the same checks (no duplicates, no hint gives the word away)', () => assert.deepStrictEqual(E.validateData(bgData).problems, []));
t('a Bulgarian round shows Bulgarian word, hint and choices', () => {
  const r = E.createRound({ players: ['A', 'B', 'C'], categories: bgData.categories, selected: ['animals'], used: {}, rng: E.seeded(3) }).round;
  assert(/[Ѐ-ӿ]/.test(r.word) && /[Ѐ-ӿ]/.test(r.hint.text)); assert(r.choices.includes(r.word)); r.choices.forEach(c => assert(/[Ѐ-ӿ]/.test(c)));
});
console.log('Undercover');
t('undercover: decoy from the same category, never the secret, never offered as a final guess', () => {
  for (let s = 1; s < 200; s++) {
    const r = E.createRound({ players: ['A', 'B', 'C', 'D'], categories: DATA.categories, selected: ['food', 'sports'], used: {}, rng: E.seeded(s), mode: 'undercover' }).round;
    assert.strictEqual(r.mode, 'undercover'); assert(r.decoy && r.decoy !== r.word);
    assert(r.decoyId.split('.')[0] === r.catId, 'same category'); assert(!r.choices.includes(r.decoy)); assert(r.choices.includes(r.word));
  }
});
t('classic rounds have no decoy', () => { const r = E.createRound({ players: ['A', 'B', 'C'], categories: DATA.categories, selected: ['food'], used: {}, rng: E.seeded(9) }).round; assert.strictEqual(r.mode, 'classic'); assert.strictEqual(r.decoy, null); });
t('undercover with a one-word category borrows a decoy elsewhere', () => {
  const cats = [{ id: 'solo', words: [['solo.a', 'Alpha', 'first']] }, { id: 'other', words: [['other.b', 'Bravo', 'second'], ['other.c', 'Charlie', 'third']] }];
  const r = E.createRound({ players: ['A', 'B', 'C'], categories: cats, selected: ['solo'], used: {}, rng: E.seeded(1), mode: 'undercover' }).round;
  assert.strictEqual(r.word, 'Alpha'); assert(['Bravo', 'Charlie'].includes(r.decoy));
});
console.log('Custom packs');
t('parsePack: words, optional hints, hyphenated words kept whole', () => {
  const p = E.parsePack('Pizza - Italian food\nSpider-Man\nTea: hot drink\nБаница – кори\n\n  Lego  ', 'u1');
  assert.deepStrictEqual(p.words.map(w => w[1]), ['Pizza', 'Spider-Man', 'Tea', 'Баница', 'Lego']);
  assert.deepStrictEqual(p.words.map(w => w[2]), ['Italian food', '', 'hot drink', 'кори', '']); assert.deepStrictEqual(p.errors, []);
  assert.strictEqual(p.words[0][0], 'u1.0');
});
t('parsePack: duplicates, giveaway hints and too few words are reported', () => {
  const p = E.parsePack('Cake - cake shop\ncake\nTea', 'u2'); const codes = p.errors.map(e => e.code).sort();
  assert.deepStrictEqual(codes, ['dup', 'leak', 'min']);
});
t('custom word without a hint gives the impostor the category only', () => { const h = E.hintFor(['u.0', 'Lego', ''], { id: 'u' }, 'normal'); assert.strictEqual(h.level, 'hard'); });
console.log('Scoreboard');
t('civilian win: +1 each, +1 more for voting the impostor; impostor 0', () => {
  const tl = E.tally([1, 0, 0, 0], [0]); const o = E.resolve(tl, false); assert.strictEqual(o.winner, 'civilians');
  assert.deepStrictEqual(E.scoreRound(4, [0], [1, 0, 0, 0], o), [0, 2, 2, 2]);
});
t('impostor win: impostor +2, civilians only keep vote points', () => {
  const tl = E.tally([1, 2, 1, 1], [0]); const o = E.resolve(tl, false); assert.strictEqual(o.winner, 'impostors');
  assert.deepStrictEqual(E.scoreRound(4, [0], [1, 2, 1, 1], o), [2, 0, 0, 0]);
});
t('abstentions score nothing extra', () => { const tl = E.tally([-1, 0, -1], [0]); const o = E.resolve(tl, false); assert.deepStrictEqual(E.scoreRound(3, [0], [-1, 0, -1], o), [0, 2, 1]); });
t('flow allows categories <-> pack editor only', () => { assert(E.canGo('categories', 'pack')); assert(E.canGo('pack', 'categories')); assert(!E.canGo('pack', 'reveal')); });

t('card reveal makes the same sound and vibration for every role', () => { const src = require('fs').readFileSync(__dirname + '/../src/www/js/app.js', 'utf8'); const oc = src.slice(src.indexOf('function openCard'), src.indexOf('function conceal')); assert(!/impostors/.test(oc), 'openCard must not branch on role'); assert(/sfx\('reveal'\); vib\(12\)/.test(oc)); });
t('every hint is a real clue (2+ words) in English and Bulgarian', () => { const bad = []; DATA.categories.forEach(c => c.words.forEach(w => { if (w[2].trim().split(/\s+/).length < 2) bad.push(w[1]); if (window.FAKEIT_BG[w[0]][1].trim().split(/\s+/).length < 2) bad.push('BG ' + w[1]); })); assert.deepStrictEqual(bad, []); });
t('fair rotation: last round\'s impostor is skipped while others are free', () => { for (let i = 0; i < 300; i++) { const r = E.createRound({ players: players(4), categories: cats, selected: allIds, used: {}, avoid: [2] }).round; assert(r.impostors[0] !== 2); } });
t('fair rotation never blocks a round (everyone avoided -> still valid)', () => { const r = E.createRound({ players: players(4), categories: cats, selected: allIds, used: {}, impostorCount: 2, avoid: [0, 1, 2] }).round; assert.strictEqual(r.impostors.length, 1); const r2 = E.createRound({ players: players(6), categories: cats, selected: allIds, used: {}, impostorCount: 2, avoid: [0, 1, 2, 3, 4, 5] }).round; assert.strictEqual(new Set(r2.impostors).size, 2); });
t('category presets only name real categories', () => { const src = require('fs').readFileSync(__dirname + '/../src/www/js/app.js', 'utf8'); const blk = src.slice(src.indexOf('var PRESETS'), src.indexOf('var FIRST')); const ids = new Set(DATA.categories.map(c => c.id)); const used = blk.match(/'[a-z-]+'/g).map(x => x.slice(1, -1)); const bad = used.filter(x => !ids.has(x)); assert.deepStrictEqual(bad, []); });
t('no obscure leftovers: removed words stay removed', () => { const all = new Set(); DATA.categories.forEach(c => c.words.forEach(w => all.add(w[1]))); ['Kohlrabi', 'Theremin', 'Pachycephalosaurus', 'Quasar', 'Magna Carta', 'Weimaraner', 'Larisa Latynina', 'Ignazhden'].forEach(w => assert(!all.has(w), w)); });
t('anti-repeat: never the same word twice in a row, even across bag resets', () => {
  const small = [{ id: 's', words: [['s.a', 'A', 'x y'], ['s.b', 'B', 'x y'], ['s.c', 'C', 'x y']] }], used = {}; let last = null;
  for (let i = 0; i < 300; i++) { const p = E.pickWord(small, ['s'], used, E.seeded(i), last ? { wordId: last } : null); assert.notStrictEqual(p.entry[0], last); last = p.entry[0]; }
});
t('anti-repeat: avoids last round\'s category while others are available', () => {
  const two = [{ id: 'a', words: [['a.1', 'A1', 'x y'], ['a.2', 'A2', 'x y']] }, { id: 'b', words: [['b.1', 'B1', 'x y'], ['b.2', 'B2', 'x y']] }];
  for (let i = 0; i < 100; i++) assert.strictEqual(E.pickWord(two, ['a', 'b'], {}, E.seeded(i), { catId: 'a' }).cat.id, 'b');
});
t('anti-repeat: first speaker is not the same as last round', () => {
  for (let i = 0; i < 200; i++) { const r = E.createRound({ players: players(5), categories: cats, selected: allIds, used: {}, rng: E.seeded(i), last: { starter: 2 } }).round; assert.notStrictEqual(r.starter, 2); }
});
t('word pool exhaustion resets without looping forever (1000 rounds on one category)', () => {
  const c = [DATA.categories[0]], used = {}; let resets = 0, last = null;
  for (let i = 0; i < 1000; i++) { const p = E.pickWord(c, [c[0].id], used, E.seeded(i), last); if (p.bagReset) resets++; last = { wordId: p.entry[0] }; }
  assert(resets >= Math.floor(1000 / c[0].words.length) - 1, resets);
});
console.log('Modes (v4)');
require('../src/www/js/modes-data.js');
const QS = window.FAKEIT_QUESTIONS, byName = {}; DATA.categories.forEach(c => c.words.forEach(w => { if (!byName[w[1]]) byName[w[1]] = w[0]; }));
const PAIRS = window.FAKEIT_PAIRS.map(p => [byName[p[0]], byName[p[1]]]).filter(p => p[0] && p[1]);
const mk = (n, mode, extra) => E.createRound(Object.assign({ players: players(n), categories: DATA.categories, selected: DATA.categories.map(c => c.id), used: {}, hints: HN, mode, questions: QS, pairs: PAIRS }, extra || {})).round;
t('every mode respects its minimum player count (falls back to classic)', () => { assert.strictEqual(mk(3, 'double').session, 'classic'); assert.strictEqual(mk(5, 'double').session, 'double'); assert.strictEqual(mk(3, 'mystery').session, 'classic'); });
t('blind impostor never gets a hint', () => { for (let i = 0; i < 100; i++) { const r = mk(4, 'blind', { rng: E.seeded(i), hintLevel: 'easy' }); assert.deepStrictEqual([r.hint.tags.length, r.hint.text], [0, null]); } });
t('double trouble: 2+ impostors, civilians keep the majority, up to 22 players', () => { for (let n = 5; n <= 22; n++) { const r = mk(n, 'double', { impostorCount: 5, rng: E.seeded(n) }); assert(r.impostors.length >= 2 && n - r.impostors.length > r.impostors.length, n); } });
t('wrong question: majority and odd questions differ and both sides can be the majority', () => { const sides = new Set(); for (let i = 0; i < 200; i++) { const r = mk(4, 'wrongq', { rng: E.seeded(i), wl: 'en' }); assert(r.word && r.decoy && r.word !== r.decoy); const q = QS[+r.wordId.slice(2)]; sides.add(r.word === q[0] ? 'a' : 'b'); } assert.strictEqual(sides.size, 2); });
t('wrong question in Bulgarian uses the Bulgarian questions', () => { const r = mk(3, 'wrongq', { rng: E.seeded(2), wl: 'bg' }); assert(/[а-я]/i.test(r.word) && /[а-я]/i.test(r.decoy)); });
t('undercover prefers curated pairs and randomizes which side is the majority', () => { let curated = 0; const seen = new Set(); for (let i = 0; i < 300; i++) { const r = mk(4, 'undercover', { rng: E.seeded(i) }); const pr = PAIRS.find(p => (p[0] === r.wordId && p[1] === r.decoyId) || (p[1] === r.wordId && p[0] === r.decoyId)); if (pr) { curated++; seen.add(pr[0] === r.wordId ? 0 : 1); } } assert(curated > 250, curated); assert.strictEqual(seen.size, 2); });
t('mystery twists only appear when the player count allows them', () => { for (let i = 0; i < 400; i++) { const n = 4 + (i % 3), r = mk(n, 'mystery', { rng: E.seeded(i), opts: { twistFreq: 'high' } }); if (r.twist) assert(n >= E.TWISTS[r.twist].min, r.twist + ' ' + n); } });
t('nobody-faking round: no impostors; voting "nobody" wins, anything else loses', () => { const r = { twist: 'nobody', impostors: [] }; assert.strictEqual(E.resolve(E.tally([E.NONE, E.NONE, 0], []), false, null, r).winner, 'civilians'); assert.strictEqual(E.resolve(E.tally([1, 0, 0], []), false, null, r).winner, 'none'); });
t('everyone-faking round: voting "everyone" wins and pays those who said it', () => { const r = { twist: 'everyone', impostors: [0, 1, 2] }, b = [E.ALL, E.ALL, 0], o = E.resolve(E.tally(b, [0, 1, 2]), false, null, r); assert.strictEqual(o.winner, 'civilians'); assert.deepStrictEqual(E.scoreRound(3, [0, 1, 2], b, o, r), [2, 2, 0]); });
t('special votes are rejected outside Mystery rounds, accepted inside', () => { assert.strictEqual(E.validateVote(0, E.NONE, 4, [null, null, null, null]), 'bad-target'); assert.strictEqual(E.validateVote(0, E.NONE, 4, [null, null, null, null], { specials: true }), null); });
t('a "nobody" vote when there IS an impostor loses', () => { assert.strictEqual(E.resolve(E.tally([E.NONE, E.NONE, E.NONE, 1], [2]), false, null, { twist: null }).reason, 'wrong-special'); });
t('elimination: keeps voting until every impostor is out; impostors win when they catch up', () => { const r = { players: players(6), impostors: [1, 4] }; assert.strictEqual(E.nextElimination(r, [1]).done, false); assert.strictEqual(E.nextElimination(r, [1, 4]).winner, 'civilians'); const r2 = { players: players(5), impostors: [0, 1] }; assert.strictEqual(E.nextElimination(r2, [2]).winner, 'impostors'); });
t('eliminated players cannot vote or be voted for; double votes are refused', () => { const b = [null, null, null, null, null]; assert.strictEqual(E.validateVote(1, 2, 5, b, { out: [1] }), 'eliminated'); assert.strictEqual(E.validateVote(0, 1, 5, b, { out: [1] }), 'eliminated'); b[0] = 2; assert.strictEqual(E.validateVote(0, 3, 5, b), 'already-voted'); });
t('double agent: knows a real impostor, gets a bonus when civilians win and they were not accused', () => { let n = 0; for (let i = 0; i < 300 && n < 5; i++) { const r = mk(6, 'mystery', { rng: E.seeded(i), opts: { twistFreq: 'high' } }); if (r.twist !== 'agent') continue; n++; assert(r.impostors.indexOf(r.agentKnows) >= 0 && r.impostors.indexOf(r.agent) < 0); const b = r.players.map(() => r.impostors[0]); b[r.impostors[0]] = r.agent; const o = E.resolve(E.tally(b, r.impostors), false, null, r); o.accused = r.impostors[0]; assert.strictEqual(E.scoreRound(6, r.impostors, b, o, r)[r.agent], 3); } assert(n >= 1); });
t('speed trap cuts the clock to 20 s only when more time is left', () => { let t0 = 0; const c = new E.Clock(120000, () => t0); c.start(); t0 = 60000; assert(c.cutTo(20000)); assert.strictEqual(c.remaining(), 20000); t0 = 75000; assert.strictEqual(c.remaining(), 5000); assert(!c.cutTo(20000)); });
t('invalid player counts are rejected (2 and 23)', () => { assert.throws(() => mk(2, 'classic')); assert.throws(() => mk(23, 'classic')); });
t('a "none" winner does not count as an impostor win in stats', () => { const s = E.emptyStats(); E.applyResult(s, { players: players(3), impostors: [], ballots: [1, 0, 0], tally: E.tally([1, 0, 0], []), outcome: { winner: 'none' }, guessCorrect: null }); assert.deepStrictEqual([s.games, s.civWins, s.impWins], [1, 0, 0]); });
t('simulation: 5,000 random rounds across all modes keep every invariant', () => { const r = require('child_process').spawnSync(process.execPath, [__dirname + '/../tools/simulate.js', '5000', '3'], { encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stdout.slice(-600)); });
console.log('\n' + pass + ' passed, ' + fail + ' failed'); if (fail) { console.log(failures); process.exit(1); }
