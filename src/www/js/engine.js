/* Fake It — pure game logic (no DOM). Works in browser (window.FakeIt) and Node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FakeIt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LIMITS = {
    minPlayers: 3, maxPlayers: 22,
    maxTotalMs: 7 * 60 * 1000,        // hard cap for discussion and for voting (initial + extensions)
    talkMs: 120000, voteMs: 120000, guessMs: 10000,
    packMin: 5, packMax: 300, packWordLen: 40, packHintLen: 60
  };

  /* ---------- helpers ---------- */
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9Ѐ-ӿ]/g, ''); }
  function nameKey(s) { return String(s).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function seeded(seed) { // mulberry32, for tests
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(ms) { var s = Math.ceil(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  /* ---------- names ---------- */
  // returns array of error codes (null = ok) per slot: 'empty' | 'duplicate'
  function validateNames(names) {
    var seen = {}, errs = names.map(function () { return null; });
    names.forEach(function (n, i) {
      var k = nameKey(n);
      if (!k) { errs[i] = 'empty'; return; }
      if (seen[k] !== undefined) { errs[i] = 'duplicate'; if (errs[seen[k]] === null) errs[seen[k]] = 'duplicate'; }
      else seen[k] = i;
    });
    return errs;
  }
  function resizeNames(names, n) { // preserves names when count changes
    n = clamp(n, LIMITS.minPlayers, LIMITS.maxPlayers);
    var out = names.slice(0, n);
    while (out.length < n) out.push('');
    return out;
  }
  function maxImpostors(n) { return clamp(Math.floor((n - 1) / 2), 1, 5); }

  /* ---------- content ---------- */
  function validateData(data) {
    var problems = [], ids = {}, count = 0;
    data.categories.forEach(function (c) {
      var words = {};
      c.words.forEach(function (e) {
        count++;
        var id = e[0], w = e[1], h = e[2], nw = norm(w), nh = norm(h);
        if (ids[id]) problems.push('duplicate id ' + id); ids[id] = 1;
        if (words[nw]) problems.push('duplicate word ' + w + ' in ' + c.id); words[nw] = 1;
        if (!w || !h) problems.push('empty field ' + id);
        if (nw === nh || (nh.length >= 4 && nw.indexOf(nh) >= 0) || (nw.length >= 4 && nh.indexOf(nw) >= 0)) problems.push('hint leaks word: ' + w + ' / ' + h);
      });
    });
    return { problems: problems, count: count, categories: data.categories.length };
  }

  /* ---------- shuffle bag: no repeats until selected categories are exhausted ---------- */
  /* Shuffle-bag word picker. Every word of the selected categories is played once before any repeats;
   * when the bag is empty it refills (bagReset) but never hands out last round's word again, and it avoids
   * last round's category while another one still has words, so similar words don't come back-to-back. */
  function pickWord(categories, selectedIds, used, rng, last) {
    rng = rng || Math.random; last = last || {};
    var sel = categories.filter(function (c) { return selectedIds.indexOf(c.id) >= 0 && c.words.length; });
    if (!sel.length) throw new Error('no categories selected');
    var avail = sel.filter(function (c) { return c.words.some(function (w) { return !used[w[0]]; }); });
    var reset = false;
    if (!avail.length) { sel.forEach(function (c) { c.words.forEach(function (w) { delete used[w[0]]; }); }); avail = sel; reset = true; }
    if (avail.length > 1 && last.catId) { var other = avail.filter(function (c) { return c.id !== last.catId; }); if (other.length) avail = other; }
    var cat = avail[Math.floor(rng() * avail.length)];
    var pool = cat.words.filter(function (w) { return !used[w[0]]; });
    if (pool.length > 1 && last.wordId) pool = pool.filter(function (w) { return w[0] !== last.wordId; });
    var entry = pool[Math.floor(rng() * pool.length)];
    used[entry[0]] = 1;
    return { cat: cat, entry: entry, bagReset: reset };
  }

  /* ---------- hint engine (v4) ----------
   * Curated words carry broad association tags (window.FAKEIT_HINTS, built + audited by tools/hint-audit.js).
   * A tag is only usable when 3+ words of the same category share it, so a hint never points at one answer.
   * level: easy   = two tags whose combination still fits 3+ words (else the most pointed single tag), category shown
   *        normal = one tag (prefers tags shared by 8+ words, avoids the tag used last time), category shown
   *        hard   = the most ambiguous tag only, category hidden
   *        expert = nothing at all (blind impostor)
   * Custom words have no tags: their own hint text is used (category shown on easy/normal). */
  var LEVELS = ['easy', 'normal', 'hard', 'expert'];
  var tagCache = {};
  function tagCounts(cat, H) {
    var ck = cat.id + ':' + cat.words.length;
    if (tagCache[ck]) return tagCache[ck];
    var cnt = {};
    cat.words.forEach(function (w) { ((H && H.words[w[0]]) || []).forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; }); });
    return (tagCache[ck] = cnt);
  }
  function hintFor(entry, cat, level, o) {
    o = o || {}; var rng = o.rng || Math.random, H = o.hints, recent = o.recent || {};
    if (LEVELS.indexOf(level) < 0) level = 'normal';
    if (level === 'expert') return { level: level, tags: [], text: null, showCat: false };
    var tags = (H && H.words[entry[0]]) || [];
    if (!tags.length) { // custom word or untagged entry: its own hint, or the category only
      if (!entry[2] || level === 'hard') return { level: entry[2] ? level : 'hard', tags: [], text: entry[2] && level === 'hard' ? entry[2] : null, showCat: level !== 'hard' };
      return { level: level, tags: [], text: entry[2], showCat: true };
    }
    var cnt = tagCounts(cat, H), last = recent[entry[0]];
    var scored = shuffle(tags.slice(), rng).map(function (k) { return { k: k, n: cnt[k] || 0 }; }).filter(function (x) { return x.n >= 3; });
    if (!scored.length) return { level: level, tags: [], text: null, showCat: level !== 'hard' };
    if (level === 'hard') { scored.sort(function (a, b) { return b.n - a.n; }); return { level: level, tags: [scored[0].k], text: null, showCat: false }; }
    var fresh = scored.filter(function (x) { return x.k !== last; }); if (fresh.length) scored = fresh;
    if (level === 'easy' && tags.length > 1) {
      var best = null; // pick the pair that still fits the most words (never a combo that only fits this one)
      for (var i = 0; i < tags.length; i++) for (var j = i + 1; j < tags.length; j++) {
        var a = tags[i], b = tags[j], both = 0;
        if ((cnt[a] || 0) < 3 || (cnt[b] || 0) < 3) continue;
        cat.words.forEach(function (w) { var t = (H.words[w[0]] || []); if (t.indexOf(a) >= 0 && t.indexOf(b) >= 0) both++; });
        if (both >= 3 && (!best || both > best.n || (both === best.n && rng() < .5))) best = { n: both, t: [a, b] };
      }
      if (best) return { level: 'easy', tags: best.t, text: null, showCat: true, fits: best.n };
    }
    if (level === 'easy') { scored.sort(function (a, b) { return a.n - b.n; }); return { level: 'easy', tags: [scored[0].k], text: null, showCat: true, fits: scored[0].n }; } // most pointed tag that still fits 3+ words
    var good = scored.filter(function (x) { return x.n >= 8; }), pick = (good.length ? good : scored)[0];
    return { level: 'normal', tags: [pick.k], text: null, showCat: true, fits: pick.n };
  }

  function buildChoices(categories, cat, entry, rng, count, exclude) {
    rng = rng || Math.random; count = count || 4;
    var secret = norm(entry[1]);
    var taken = {}; taken[secret] = 1;
    (exclude || []).forEach(function (w) { taken[norm(w)] = 1; });
    var out = [];
    function ok(w) {
      var n = norm(w[1]);
      if (taken[n]) return false;
      if (n.length >= 4 && (secret.indexOf(n) >= 0 || n.indexOf(secret) >= 0)) return false;
      return true;
    }
    function take(list) {
      shuffle(list, rng).forEach(function (w) { if (out.length < count - 1 && ok(w)) { taken[norm(w[1])] = 1; out.push(w[1]); } });
    }
    take(cat.words);
    if (out.length < count - 1) { // tiny category: borrow from the rest
      var rest = []; categories.forEach(function (c) { if (c !== cat) rest = rest.concat(c.words); }); take(rest);
    }
    out.push(entry[1]);
    return shuffle(out, rng);
  }

  /* ---------- rounds ---------- */
  // Undercover mode: the impostor gets a different word from the same category and is not told.
  function pickDecoy(categories, cat, entry, rng) {
    var secret = norm(entry[1]);
    function ok(w) { var n = norm(w[1]); return w[0] !== entry[0] && n !== secret && !(n.length >= 4 && secret.indexOf(n) >= 0) && !(secret.length >= 4 && n.indexOf(secret) >= 0); }
    var pool = cat.words.filter(ok);
    if (!pool.length) categories.forEach(function (c) { if (c !== cat) c.words.forEach(function (w) { if (ok(w)) pool.push(w); }); });
    return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
  }
  /* ---------- game modes (v4) ----------
   * classic    one impostor (or more), impostor gets a hint by difficulty
   * blind      impostor gets no hint (category optional)
   * undercover impostor gets a related word (curated pairs first) and doesn't know they're different
   * double     2+ impostors; optional: they know each other; optional: keep voting until all are caught
   * mystery    a secret twist is picked for some rounds (frequency setting), revealed at the end
   * wrongq     everyone answers a question; one player has a different but compatible question
   * chaos      a random compatible mode + one public rule every round
   * sudden     classic with short timers (the app shortens them) */
  var MODES = { classic: 3, blind: 3, undercover: 3, double: 5, mystery: 4, wrongq: 3, chaos: 3, sudden: 3 }; // mode -> min players
  var TWISTS = { nobody: { min: 3, secret: true }, everyone: { min: 3, secret: true }, partners: { min: 5, secret: true }, agent: { min: 5, secret: true }, hidden: { min: 5, secret: true }, reverse: { min: 3, secret: true },
    oneword: { min: 3 }, silent: { min: 3 }, speed: { min: 3 }, lastchance: { min: 3 } };
  var MODIFIERS = ['oneword', 'silent', 'fivesec', 'norepeat', 'reverse', 'short', 'speed'];
  var FREQ = { low: .3, normal: .5, high: .8 };
  var NONE = -2, ALL = -3; // special ballots: "nobody is faking" / "everyone is faking"
  function modeAllowed(mode, n) { return MODES[mode] !== undefined && n >= MODES[mode]; }
  function pickOne(list, rng, not) { var l = list.filter(function (x) { return x !== not; }); if (!l.length) l = list; return l[Math.floor(rng() * l.length)]; }
  function findEntry(categories, id) { for (var i = 0; i < categories.length; i++) for (var j = 0; j < categories[i].words.length; j++) if (categories[i].words[j][0] === id) return { cat: categories[i], entry: categories[i].words[j] }; return null; }
  function createRound(o) {
    var rng = o.rng || Math.random, n = o.players.length, last = o.last || {}, opt = o.opts || {};
    if (n < LIMITS.minPlayers || n > LIMITS.maxPlayers) throw new Error('bad player count');
    var session = MODES[o.mode] !== undefined ? o.mode : 'classic';
    if (!modeAllowed(session, n)) session = 'classic';
    var mode = session, modifier = null, twist = null;
    if (session === 'chaos') {
      mode = pickOne(['classic', 'blind', 'undercover', 'double', 'mystery', 'wrongq'].filter(function (m) { return modeAllowed(m, n) && (m !== 'wrongq' || (o.questions && o.questions.length)); }), rng, last.mode);
      modifier = pickOne(MODIFIERS, rng, last.modifier);
    }
    if (session === 'sudden') mode = 'classic';
    if (mode === 'mystery') {
      mode = 'classic';
      if (rng() < (FREQ[opt.twistFreq] || FREQ.normal)) twist = pickOne(Object.keys(TWISTS).filter(function (k) { return n >= TWISTS[k].min && (k !== 'speed' || !modifier); }), rng, last.twist);
      if (twist === 'reverse') mode = 'undercover';
      if (twist && !TWISTS[twist].secret) modifier = twist === 'lastchance' ? modifier : twist; // public twists are announced like rules
    }
    if (mode === 'wrongq' && !(o.questions && o.questions.length)) mode = 'classic';
    var k = clamp(o.impostorCount || 1, 1, maxImpostors(n));
    if (mode === 'double') k = clamp(Math.max(2, o.impostorCount || 2), 2, maxImpostors(n));
    if (twist === 'partners') k = 2;
    if (twist === 'agent') k = 1;
    if (twist === 'hidden') k = 1 + Math.floor(rng() * maxImpostors(n));
    var idx = shuffle(o.players.map(function (_, i) { return i; }), rng);
    // fair rotation: players who were impostor last round go to the back of the line (if enough others are left)
    var avoid = Array.isArray(o.avoid) ? o.avoid.filter(function (i) { return i >= 0 && i < n; }) : [];
    if (avoid.length && n - avoid.length >= k) idx = idx.filter(function (i) { return avoid.indexOf(i) < 0; }).concat(idx.filter(function (i) { return avoid.indexOf(i) >= 0; }));
    var impostors = idx.slice(0, k).sort(function (a, b) { return a - b; });
    if (twist === 'nobody') impostors = [];
    if (twist === 'everyone') impostors = o.players.map(function (_, i) { return i; });
    var round = { players: o.players.slice(), session: session, mode: mode, twist: twist, modifier: modifier, impostors: impostors,
      impKnow: mode === 'double' ? !!opt.impKnow : twist === 'partners', elim: mode === 'double' && !!opt.elim, hiddenCount: twist === 'hidden' || twist === 'nobody' || twist === 'everyone',
      finalForced: twist === 'lastchance', specials: session === 'mystery' || (session === 'chaos' && !!twist), decoyId: null, decoy: null, agent: null, agentKnows: null };
    round.starter = o.randomStarter === false ? 0 : (function () { var st = Math.floor(rng() * n); if (n > 1 && st === last.starter) st = (st + 1 + Math.floor(rng() * (n - 1))) % n; return st; })();
    if (twist === 'agent') { var civs = idx.slice(k); round.agent = civs[Math.floor(rng() * civs.length)]; round.agentKnows = impostors[0]; }
    var bagReset = false;
    if (mode === 'wrongq') { // questions: id 'q.<i>' in the same shuffle bag as words
      var qs = o.questions, free = qs.map(function (_, i) { return i; }).filter(function (i) { return !o.used['q.' + i] && 'q.' + i !== last.wordId; });
      if (!free.length) { qs.forEach(function (_, i) { delete o.used['q.' + i]; }); free = qs.map(function (_, i) { return i; }).filter(function (i) { return 'q.' + i !== last.wordId || qs.length === 1; }); bagReset = true; }
      var qi = free[Math.floor(rng() * free.length)], q = qs[qi], flip = rng() < .5, bg = o.wl === 'bg';
      o.used['q.' + qi] = 1;
      var A = bg ? q[2] : q[0], Bq = bg ? q[3] : q[1];
      round.catId = 'questions'; round.wordId = 'q.' + qi; round.word = flip ? Bq : A; round.decoy = flip ? A : Bq; round.decoyId = round.wordId + '.b';
      round.hint = { level: 'expert', tags: [], text: null, showCat: false }; round.choices = [];
      return { round: round, bagReset: bagReset };
    }
    var pick = null, decoy = null;
    if (mode === 'undercover' && o.pairs && o.pairs.length) { // curated pairs whose words are in the selected categories
      var cand = [];
      o.pairs.forEach(function (pr) { [0, 1].forEach(function (side) {
        var main = findEntry(o.categories, pr[side]), other = findEntry(o.categories, pr[1 - side]);
        if (main && other && o.selected.indexOf(main.cat.id) >= 0 && !o.used[main.entry[0]] && main.entry[0] !== last.wordId) cand.push({ main: main, other: other });
      }); });
      if (cand.length) { var c = cand[Math.floor(rng() * cand.length)]; pick = { cat: c.main.cat, entry: c.main.entry }; decoy = c.other.entry; o.used[pick.entry[0]] = 1; }
    }
    if (!pick) { var pw = pickWord(o.categories, o.selected, o.used, rng, last); pick = { cat: pw.cat, entry: pw.entry }; bagReset = pw.bagReset; }
    if (mode === 'undercover' && !decoy) decoy = pickDecoy(o.categories, pick.cat, pick.entry, rng);
    if (mode === 'undercover' && !decoy) mode = round.mode = 'classic';
    var level = mode === 'blind' ? 'expert' : (o.hintLevel || 'normal');
    round.catId = pick.cat.id; round.wordId = pick.entry[0]; round.word = pick.entry[1];
    round.hint = hintFor(pick.entry, pick.cat, level, { rng: rng, hints: o.hints, recent: o.recentHints });
    if (mode === 'blind' && opt.blindCat) round.hint.showCat = true;
    if (twist === 'everyone') round.hint = hintFor(pick.entry, pick.cat, 'normal', { rng: rng, hints: o.hints, recent: o.recentHints }); // everyone gets the same clue
    if (decoy) { round.decoyId = decoy[0]; round.decoy = decoy[1]; }
    round.choices = buildChoices(o.categories, pick.cat, pick.entry, rng, 4, decoy ? [decoy[1]] : null);
    return { round: round, bagReset: bagReset };
  }

  // one word per line; optional hint after " - ", " – ", " — " or ":" (so "Spider-Man" stays one word)
  function parsePack(text, prefix) {
    var words = [], errors = [], seen = {};
    String(text || '').split(/\r?\n/).forEach(function (raw) {
      var s = raw.trim(); if (!s) return;
      var m = s.match(/^(.+?)\s+[-–—]\s+(.+)$/) || s.match(/^(.+?)\s*[:–—]\s*(.+)$/);
      var w = (m ? m[1] : s).trim().slice(0, LIMITS.packWordLen), h = (m ? m[2] : '').trim().slice(0, LIMITS.packHintLen);
      if (!w) return;
      var nw = norm(w) || w.toLowerCase(), nh = norm(h);
      if (seen[nw]) { errors.push({ code: 'dup', w: w }); return; }
      seen[nw] = 1;
      if (h && (nw === nh || (nh.length >= 4 && nw.indexOf(nh) >= 0) || (nw.length >= 4 && nh.indexOf(nw) >= 0))) errors.push({ code: 'leak', w: w });
      words.push([prefix + '.' + words.length, w, h]);
    });
    if (words.length < LIMITS.packMin) errors.push({ code: 'min', n: LIMITS.packMin });
    if (words.length > LIMITS.packMax) errors.push({ code: 'max', n: LIMITS.packMax });
    return { words: words, errors: errors };
  }

  /* ---------- party scoreboard ---------- */
  // civilians: +1 for a civilian win, +1 for voting for an impostor; impostors: +2 for an impostor win
  function scoreRound(n, impostors, ballots, outcome, round) {
    var pts = [], civWin = outcome.winner === 'civilians', tw = round && round.twist;
    for (var i = 0; i < n; i++) {
      var p = 0, b = ballots[i];
      if (tw === 'nobody' || tw === 'everyone') { if (b === (tw === 'nobody' ? NONE : ALL)) p += 2; pts.push(p); continue; } // spotting the twist pays
      if (impostors.indexOf(i) >= 0) { if (outcome.winner === 'impostors') p += 2; }
      else { if (civWin) p += 1; if (b !== null && b !== undefined && b >= 0 && impostors.indexOf(b) >= 0) p += 1; }
      if (round && round.agent === i && civWin && (!outcome.accused || outcome.accused !== i)) p += 1; // double agent bonus
      pts.push(p);
    }
    return pts;
  }

  /* ---------- timer (monotonic: never runs backwards, survives background via wall time) ---------- */
  function Clock(totalMs, now) {
    this._now = now || Date.now; this._last = 0;
    this.total = totalMs; this.base = 0; this.t0 = null; this.max = LIMITS.maxTotalMs;
  }
  Clock.prototype.mono = function () { var t = this._now(); if (t < this._last) t = this._last; this._last = t; return t; };
  Clock.prototype.running = function () { return this.t0 !== null; };
  Clock.prototype.start = function () { if (this.t0 === null) this.t0 = this.mono(); };
  Clock.prototype.pause = function () { if (this.t0 !== null) { this.base = this.elapsed(); this.t0 = null; } };
  Clock.prototype.resume = Clock.prototype.start;
  Clock.prototype.elapsed = function () { var e = this.base + (this.t0 === null ? 0 : this.mono() - this.t0); return clamp(e, 0, this.total); };
  Clock.prototype.remaining = function () { return this.total - this.elapsed(); };
  Clock.prototype.fill = function () { return this.total ? this.elapsed() / this.total : 1; };
  Clock.prototype.done = function () { return this.remaining() <= 0; };
  Clock.prototype.room = function () { return this.max - this.total; };
  Clock.prototype.extend = function (ms) { if (this.t0 !== null) { this.base = this.elapsed(); this.t0 = this.mono(); } else this.base = this.elapsed(); var add = Math.min(ms, this.room()); if (add <= 0) return 0; this.total += add; return add; };
  Clock.prototype.cutTo = function (ms) { if (this.remaining() <= ms) return false; var e = this.elapsed(); if (this.t0 !== null) this.t0 = this.mono(); this.base = e; this.total = e + ms; return true; }; // Speed Trap
  Clock.prototype.save = function () { return { total: this.total, base: this.elapsed(), running: this.running(), at: Date.now() }; };
  Clock.restore = function (s, now) {
    var c = new Clock(s.total, now); c.base = s.base;
    if (s.running) { var t = c.mono(); c.base = Math.min(s.total, s.base + Math.max(0, t - s.at)); c.t0 = t; }
    return c;
  };

  /* ---------- voting ---------- */
  function validateVote(voter, target, n, ballots, o) {
    o = o || {};
    if (voter < 0 || voter >= n) return 'bad-voter';
    if ((o.out || []).indexOf(voter) >= 0) return 'eliminated';
    if (ballots[voter] !== null && ballots[voter] !== undefined) return 'already-voted';
    if (target === null || target === -1) return null; // abstain is allowed
    if (target === NONE || target === ALL) return o.specials ? null : 'bad-target';
    if (target < 0 || target >= n) return 'bad-target';
    if ((o.out || []).indexOf(target) >= 0) return 'eliminated';
    if (target === voter) return 'self-vote';
    return null;
  }
  function tally(ballots, impostors) {
    var n = ballots.length, counts = ballots.map(function () { return 0; }), abstain = 0, none = 0, all = 0;
    ballots.forEach(function (b) { if (b === NONE) none++; else if (b === ALL) all++; else if (b === null || b === undefined || b < 0) abstain++; else counts[b]++; });
    var top = Math.max(none, all, Math.max.apply(null, counts)), leaders = [];
    counts.forEach(function (c, i) { if (c === top && top > 0) leaders.push(i); });
    if (none === top && top > 0) leaders.push(NONE); if (all === top && top > 0) leaders.push(ALL);
    var topIdx = leaders.length === 1 ? leaders[0] : null;
    var caught = topIdx !== null && topIdx >= 0 && impostors.indexOf(topIdx) >= 0;
    var kind = top === 0 ? 'novotes' : leaders.length > 1 ? 'tie' : topIdx === NONE ? 'nobody' : topIdx === ALL ? 'everyone' : caught ? 'caught' : 'wrongperson';
    return { counts: counts, abstain: abstain, none: none, all: all, top: top, leaders: leaders, topIdx: topIdx, caught: caught, kind: kind };
  }
  function resolve(t, finalChanceOn, guessCorrect, round) {
    var tw = round && round.twist;
    if (tw === 'nobody') return t.kind === 'nobody' ? { winner: 'civilians', reason: 'nobody-spotted' } : { winner: 'none', reason: 'nobody-fooled' };
    if (tw === 'everyone') return t.kind === 'everyone' ? { winner: 'civilians', reason: 'everyone-spotted' } : { winner: 'none', reason: 'everyone-fooled' };
    if (t.kind === 'nobody' || t.kind === 'everyone') return { winner: 'impostors', reason: 'wrong-special' };
    if (!t.caught) return { winner: 'impostors', reason: t.kind === 'wrongperson' ? 'wrong-accusation' : t.kind === 'tie' ? 'tie' : 'no-votes' };
    if (!finalChanceOn) return { winner: 'civilians', reason: 'caught' };
    return guessCorrect ? { winner: 'impostors', reason: 'final-guess' } : { winner: 'civilians', reason: 'caught-wrong-guess' };
  }
  // Double Trouble with elimination: after a correct catch, keep voting while impostors are left and still outnumbered
  function nextElimination(round, out) {
    var left = round.impostors.filter(function (i) { return out.indexOf(i) < 0; }), civ = round.players.length - out.length - left.length;
    if (!left.length) return { done: true, winner: 'civilians', reason: 'all-caught' };
    if (left.length >= civ) return { done: true, winner: 'impostors', reason: 'outnumbered' };
    return { done: false, left: left.length };
  }

  /* ---------- phases ---------- */
  var FLOW = {
    home: ['lobby', 'modes', 'categories', 'settings', 'stats', 'howto', 'reveal', 'ready', 'discussion', 'voting', 'accusation', 'finalguess', 'results'], // last ones = Continue Party
    lobby: ['home', 'modes', 'categories', 'settings', 'reveal'],
    modes: ['home', 'lobby', 'settings'],
    categories: ['home', 'lobby', 'pack'], pack: ['categories'], settings: ['home', 'lobby', 'modes'], stats: ['home'], howto: ['home'],
    reveal: ['ready', 'home'], ready: ['discussion', 'home'], discussion: ['voting', 'home'],
    voting: ['accusation', 'home'], accusation: ['finalguess', 'results', 'voting', 'home'],
    finalguess: ['results', 'home'], results: ['reveal', 'lobby', 'categories', 'home']
  };
  function canGo(from, to) { return !!FLOW[from] && FLOW[from].indexOf(to) >= 0; }

  /* ---------- stats ---------- */
  function emptyStats() { return { games: 0, civWins: 0, impWins: 0, caught: 0, escaped: 0, guessRight: 0, guessWrong: 0, streak: 0, best: 0, players: {} }; }
  function P(s, name) { var k = nameKey(name); return s.players[k] || (s.players[k] = { name: name.trim(), played: 0, asImp: 0, impWins: 0, escapes: 0, correctVotes: 0, suspected: 0 }); }
  function applyResult(s, r) { // r: {players, impostors, ballots, tally, outcome, guessCorrect|null}
    s.games++;
    if (r.outcome.winner === 'civilians') { s.civWins++; s.streak++; s.best = Math.max(s.best, s.streak); } else if (r.outcome.winner === 'impostors') { s.impWins++; s.streak = 0; }
    if (r.tally.caught) s.caught++; else s.escaped++;
    if (r.guessCorrect === true) s.guessRight++; if (r.guessCorrect === false) s.guessWrong++;
    r.players.forEach(function (nm, i) {
      var p = P(s, nm); p.played++;
      var isImp = r.impostors.indexOf(i) >= 0;
      if (isImp) { p.asImp++; if (r.outcome.winner === 'impostors') p.impWins++; if (!r.tally.caught) p.escapes++; }
      else p.suspected += r.tally.counts[i] || 0;
      var b = r.ballots[i]; if (b !== null && b !== undefined && b >= 0 && r.impostors.indexOf(b) >= 0 && !isImp) p.correctVotes++;
    });
    return s;
  }
  function awards(s) {
    var list = Object.keys(s.players).map(function (k) { return s.players[k]; });
    function best(key, id) { var m = null; list.forEach(function (p) { if (p[key] > 0 && (!m || p[key] > m[key])) m = p; }); return m ? { id: id, name: m.name, value: m[key] } : null; }
    return [best('impWins', 'deception'), best('correctVotes', 'detective'), best('suspected', 'suspicious'), best('escapes', 'survivor')].filter(Boolean);
  }

  return {
    LIMITS: LIMITS, norm: norm, nameKey: nameKey, shuffle: shuffle, seeded: seeded, clamp: clamp, fmt: fmt,
    validateNames: validateNames, resizeNames: resizeNames, maxImpostors: maxImpostors, validateData: validateData,
    MODES: MODES, TWISTS: TWISTS, MODIFIERS: MODIFIERS, NONE: NONE, ALL: ALL, modeAllowed: modeAllowed, nextElimination: nextElimination, pickWord: pickWord, hintFor: hintFor, tagCounts: tagCounts, HINT_LEVELS: LEVELS, buildChoices: buildChoices, pickDecoy: pickDecoy, createRound: createRound, parsePack: parsePack, scoreRound: scoreRound,
    Clock: Clock, validateVote: validateVote, tally: tally, resolve: resolve, FLOW: FLOW, canGo: canGo,
    emptyStats: emptyStats, applyResult: applyResult, awards: awards
  };
});
