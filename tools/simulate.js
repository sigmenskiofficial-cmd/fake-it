#!/usr/bin/env node
/* Fake It engine simulation: plays N random rounds across every mode, player count 3-22 and hint level,
 * with random ballots, and checks the invariants. Usage: node tools/simulate.js [rounds=100000] [seed=1] */
'use strict';
const path = require('path'), W = path.join(__dirname, '..', 'src', 'www', 'js');
global.window = global.window || {};
require(path.join(W, 'data.js')); require(path.join(W, 'hints.js')); require(path.join(W, 'modes-data.js'));
const E = require(path.join(W, 'engine.js'));
const N = +(process.argv[2] || 100000), rng = E.seeded(+(process.argv[3] || 1));
const cats = window.FAKEIT_DATA.categories, ids = cats.map(c => c.id), H = window.FAKEIT_HINTS, Q = window.FAKEIT_QUESTIONS;
const byName = {}; cats.forEach(c => c.words.forEach(w => { if (!byName[w[1]]) byName[w[1]] = w[0]; }));
const pairs = window.FAKEIT_PAIRS.map(p => [byName[p[0]], byName[p[1]]]).filter(p => p[0] && p[1]);
const modes = Object.keys(E.MODES), levels = E.HINT_LEVELS, stats = { rounds: 0, byMode: {}, twists: {}, winners: {}, errors: [] };
const fail = (msg, ctx) => { if (stats.errors.length < 20) stats.errors.push(msg + ' ' + JSON.stringify(ctx).slice(0, 300)); };
const used = {}; let last = null, prevImp = null;
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const n = 3 + Math.floor(rng() * 20), mode = modes[Math.floor(rng() * modes.length)], players = Array.from({ length: n }, (_, k) => 'P' + k);
  const sel = rng() < .5 ? ids : ids.filter(() => rng() < .15).concat([ids[0]]);
  const opts = { impKnow: rng() < .5, elim: rng() < .5, blindCat: rng() < .5, twistFreq: ['low', 'normal', 'high'][Math.floor(rng() * 3)] };
  let r;
  try {
    r = E.createRound({ players, categories: cats, selected: sel, used, impostorCount: 1 + Math.floor(rng() * 5), hintLevel: levels[Math.floor(rng() * 4)], hints: H, recentHints: {}, rng, mode, opts, pairs, questions: Q, wl: rng() < .5 ? 'bg' : 'en', last, avoid: rng() < .5 ? prevImp : null }).round;
  } catch (e) { fail('createRound threw: ' + e.message, { n, mode }); continue; }
  stats.rounds++; stats.byMode[r.mode] = (stats.byMode[r.mode] || 0) + 1; if (r.twist) stats.twists[r.twist] = (stats.twists[r.twist] || 0) + 1;
  // invariants
  const imps = r.impostors;
  if (new Set(imps).size !== imps.length || imps.some(x => x < 0 || x >= n)) fail('bad impostor list', { imps, n });
  if (r.twist === 'nobody' ? imps.length !== 0 : r.twist === 'everyone' ? imps.length !== n : (imps.length < 1 || imps.length > E.maxImpostors(n))) fail('impostor count', { twist: r.twist, k: imps.length, n });
  if (!r.twist && r.mode !== 'wrongq' && n - imps.length <= imps.length) fail('no civilian majority', { n, k: imps.length });
  if (r.mode === 'double' && imps.length < 2) fail('double needs 2+', { k: imps.length });
  if (!E.modeAllowed(r.session, n)) fail('mode not allowed for player count', { session: r.session, n });
  if (r.starter < 0 || r.starter >= n) fail('bad starter', { s: r.starter });
  if (last && n > 1 && last.n === n && r.starter === last.starter && r.session === last.session) fail('starter repeated', { s: r.starter });
  if (last && r.wordId === last.wordId) fail('same word twice in a row', { w: r.wordId });
  if (r.mode === 'undercover' && (!r.decoy || E.norm(r.decoy) === E.norm(r.word))) fail('bad decoy', { w: r.word, d: r.decoy });
  if (r.mode === 'wrongq' && (!r.word || !r.decoy || r.word === r.decoy)) fail('bad questions', r);
  if (r.mode !== 'wrongq' && r.hint.tags.some(k => !H.vocab[k])) fail('unknown tag', r.hint);
  if (r.mode === 'blind' && (r.hint.tags.length || r.hint.text)) fail('blind impostor got a hint', r.hint);
  if (r.agent !== null && (imps.indexOf(r.agent) >= 0 || imps.indexOf(r.agentKnows) < 0)) fail('bad double agent', r);
  if (r.mode !== 'wrongq' && r.choices.length && (r.choices.indexOf(r.word) < 0 || new Set(r.choices).size !== r.choices.length)) fail('bad choices', r.choices);
  // random ballots incl. specials, then resolve
  const out = [];
  let outcome = null, guard = 0;
  while (!outcome && guard++ < 30) {
    const ballots = players.map((_, v) => { if (out.indexOf(v) >= 0) return -1; const x = rng(); if (x < .1) return -1; if (r.specials && x < .18) return x < .14 ? E.NONE : E.ALL; let tgt; do { tgt = Math.floor(rng() * n); } while (tgt === v || out.indexOf(tgt) >= 0); return tgt; });
    ballots.forEach((b, v) => { if (b !== -1 && E.validateVote(v, b, n, players.map(() => null), { specials: r.specials, out })) fail('generated ballot rejected', { v, b }); });
    const T = E.tally(ballots, imps);
    if (T.counts.reduce((a, b) => a + b, 0) + T.abstain + T.none + T.all !== n) fail('tally does not add up', T);
    if (r.elim && T.caught) { out.push(T.topIdx); const ne = E.nextElimination(r, out); if (ne.done) outcome = { winner: ne.winner, reason: ne.reason }; continue; }
    outcome = E.resolve(T, rng() < .5, rng() < .5, r); outcome.accused = T.topIdx;
    const pts = E.scoreRound(n, imps, ballots, outcome, r);
    if (pts.length !== n || pts.some(p => p < 0 || p > 3)) fail('bad points', pts);
  }
  if (!outcome) fail('round never finished', { mode: r.mode });
  else stats.winners[outcome.winner] = (stats.winners[outcome.winner] || 0) + 1;
  last = { wordId: r.wordId, catId: r.catId, starter: r.starter, mode: r.mode, twist: r.twist, modifier: r.modifier, n, session: r.session }; prevImp = imps;
}
stats.ms = Date.now() - t0;
console.log(JSON.stringify(stats, null, 1));
if (stats.errors.length) process.exit(1);
