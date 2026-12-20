/* Fake It — UI + flow. Logic lives in engine.js; content in data.js; strings in i18n.js */
(function () {
  'use strict';
  var E = window.FakeIt, CATS = window.FAKEIT_DATA.categories, root = document.getElementById('root');
  var BGD = window.FAKEIT_BG || {}, BGC = window.FAKEIT_BG_CATS || {}, ENW = {};
  CATS.forEach(function (c) { c.bg = BGC[c.id] || c.name; c.words.forEach(function (w) { ENW[w[0]] = w[1]; }); });
  var LS = 'fakeit-v2', SS = 'fakeit-session-v2';
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- persisted preferences ---------- */
  var VERSION = '4.0';
  var PRESETS = {
    everyday: ['food', 'drinks', 'animals', 'places', 'jobs', 'sports', 'transport', 'gadgets', 'clothes', 'furniture', 'kitchen', 'school', 'everyday-objects', 'fast-food', 'fruits', 'vegetables', 'desserts', 'party', 'shops', 'beach', 'winter', 'relationships', 'emotions', 'body-health', 'holidays', 'travel', 'weather', 'countries', 'cities', 'brands', 'office', 'childhood'],
    party: ['movies', 'tv-shows', 'music', 'music-artists', 'celebrities', 'video-games', 'social-media', 'internet-culture', 'superheroes', 'cartoons', 'anime', 'sports-stars', 'football', 'party', 'brands', 'fast-food', 'relationships'],
    kids: ['animals', 'fruits', 'vegetables', 'desserts', 'cartoons', 'childhood', 'farm', 'sea-life', 'birds', 'dinosaurs', 'fantasy', 'school', 'everyday-objects', 'weather', 'space', 'bugs', 'beach', 'winter', 'holidays'],
    bg: ['bulgaria', 'bg-food', 'bg-traditions', 'cities'],
    nerd: ['science', 'history', 'mythology', 'space', 'dinosaurs', 'car-brands', 'dog-breeds', 'landmarks', 'instruments', 'flowers-plants', 'board-games', 'technology', 'detective']
  };
  var FIRST = !load(LS, null);
  var P = Object.assign({ lang: 'en', theme: 'dark', talkMs: 120000, voteMs: 120000, hint: 'normal', final: true, guessMs: 10000, imp: 1, starter: true, sound: true, haptic: true, motion: false, awake: true, track: true, selected: null, fav: [], names: ['', '', ''], av: [], used: {}, stats: E.emptyStats(), wlang: null, mode: 'classic', custom: [], board: {}, fair: true, size: 'n', impKnow: false, elim: false, blindCat: true, twistFreq: 'normal', roundsGoal: 0, setups: [], groups: [] }, load(LS, {}));
  if (!P.selected) { P.selected = PRESETS.everyday.slice(); FIRST = true; } // new players start with everyday words everyone knows
  if (FIRST) P.known = CATS.map(function (c) { return c.id; });
  var known = Array.isArray(P.known) ? P.known : CATS.map(function (c) { return c.id; }).filter(function (id) { return ['bg-food', 'bg-traditions', 'bugs', 'farm', 'beach', 'winter', 'camping', 'office', 'childhood', 'spooky', 'detective'].indexOf(id) < 0; });
  CATS.forEach(function (c) { if (known.indexOf(c.id) < 0 && P.selected.indexOf(c.id) < 0) P.selected.push(c.id); }); // categories added in an update start switched on
  P.known = CATS.map(function (c) { return c.id; });
  if (!Array.isArray(P.custom)) P.custom = [];
  if (!P.board || typeof P.board !== 'object') P.board = {};
  P.selected = P.selected.filter(function (id) { return allCats('en').some(function (c) { return c.id === id; }); });
  function savePrefs() { save(LS, P); }
  /* ---------- word sets: English, Bulgarian, custom packs ---------- */
  var CATS_BG = null, PACK_ICON = '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6"/>';
  function wordLang() { return P.wlang || P.lang; }
  function bgCats() { if (!CATS_BG) CATS_BG = CATS.map(function (c) { return { id: c.id, name: c.name, bg: c.bg, color: c.color, icon: c.icon, words: c.words.map(function (w) { var b = BGD[w[0]]; return b && b[2] ? [w[0], b[2], b[1]] : w; }) }; }); return CATS_BG; }
  function customCats() { return P.custom.map(function (p) { return { id: p.id, name: p.name, bg: p.name, color: p.color, icon: PACK_ICON, custom: true, words: p.words }; }); }
  function allCats(wl) { return (wl === 'bg' ? bgCats() : CATS).concat(customCats()); }
  var QS = window.FAKEIT_QUESTIONS || [], PAIR_IDS = (function () { var byName = {}; CATS.forEach(function (c) { c.words.forEach(function (w) { if (!byName[w[1]]) byName[w[1]] = w[0]; }); }); return (window.FAKEIT_PAIRS || []).map(function (p) { return [byName[p[0]], byName[p[1]]]; }).filter(function (p) { return p[0] && p[1]; }); })();
  var MODE_LIST = ['classic', 'blind', 'undercover', 'double', 'mystery', 'wrongq', 'chaos', 'sudden'];
  var MODE_ICON = { classic: 'eye', blind: 'eyeoff', undercover: 'mask', double: 'users', mystery: 'gift', wrongq: 'chat', chaos: 'bolt', sudden: 'clock' };
  function tms(k) { var r = G && G.round; if (r && r.session === 'sudden') return { talk: 45000, vote: 30000, guess: 8000 }[k]; if (k === 'talk' && r && r.modifier === 'short') return 60000; return { talk: P.talkMs, vote: P.voteMs, guess: P.guessMs }[k]; }
  function finalOn() { var r = G.round; return (P.final || r.finalForced) && r.mode !== 'wrongq' && r.twist !== 'nobody' && r.twist !== 'everyone' && r.choices && r.choices.length > 1; }
  function catName(c) { return P.lang === 'bg' ? (c.bg || c.name) : c.name; }
  function catOf(id, wl) { return allCats(wl).filter(function (c) { return c.id === id; })[0] || { id: id, name: '?', bg: '?', words: [] }; }
  function t(k, v) { var s = (window.I18N[P.lang] || window.I18N.en)[k]; if (s === undefined) s = window.I18N.en[k] || k; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }

  /* ---------- icons / art ---------- */
  var IC = {
    back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
    star: '<path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800 6.600 19.700l1.100-6.100L3.200 9.400l6.100-.8z"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4.500v15l12-7.500z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.400-1 .9-1 1.700M12 17h.01"/>',
    up: '<path d="M6 13l6-6 6 6M6 19l6-6 6 6"/>', chev: '<path d="M9 5l7 7-7 7"/>', bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', heart: '<path d="M12 20s-8-5-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15 12 20 12 20z"/>',
    moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', drop: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>', dia: '<path d="M12 3l8 9-8 9-8-9z"/>', plusb: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
    skip: '<path d="M5 5l9 7-9 7zM18 5v14"/>', pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>', trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    snd: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a7.500 7.500 0 0 1 0 11"/>', mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.500l5 5M22 9.500l-5 5"/>',
    shuf: '<path d="M3 7h3c5 0 6 10 11 10h4M3 17h3c2 0 3-1.500 4-3M14 9.500C15 8 16 7 18 7h3M18 4l3 3-3 3M18 14l3 3-3 3"/>', share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>',
    crown: '<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>', eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.600 6.100A10 10 0 0 1 12 6c6.500 0 10 6 10 6a17 17 0 0 1-3.300 3.900M6.600 6.600C3.700 8.400 2 12 2 12s3.500 7 10 7c1.800 0 3.300-.500 4.600-1.200"/>', mask: '<path d="M3 7c3-1 6-1 9 1 3-2 6-2 9-1-1 6-3 9-6 9-2 0-2-2-3-2s-1 2-3 2c-3 0-5-3-6-9z"/><path d="M8 11h1M15 11h1"/>', users: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.500-4 3-6 6.500-6s6 2 6.500 6"/><circle cx="17" cy="9" r="2.500"/><path d="M17 14c2.500 0 4.200 1.800 4.500 5"/>', gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7c-1-3-5-4-5-1 0 1 1 1 5 1zM12 7c1-3 5-4 5-1 0 1-1 1-5 1z"/>', clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', chat: '<path d="M4 5h16v11H10l-6 4z"/><path d="M9 10h6"/>'
  };
  function ico(n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; }
  function cico(c) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + c.icon + '</svg>'; }
  var PAL = ['#FF6B6B', '#FFB020', '#FFD447', '#9BE564', '#29C780', '#17BEBB', '#3DA9FC', '#5689FF', '#7B6CF6', '#A66CFF', '#E56BFF', '#FF5D8F', '#FF8A3D', '#C9E265', '#4DD6A8', '#74C0FC', '#B197FC', '#F783AC', '#FFA94D', '#8CE99A', '#66D9E8', '#E599F7'];
  /* original cartoon characters, generated from a seed (skin, hair, eyes, mouth, accessory) */
  var SKIN = ['#FFDCBD', '#F6C69B', '#E3A574', '#C98552', '#9C6139', '#6B4128'];
  var HAIRC = ['#2A1B14', '#5B3420', '#8A5A2B', '#E9B44C', '#C9452F', '#1D1E2B', '#7B6CF6', '#FF5D8F', '#17BEBB', '#F3F3F3'];
  var ACCC = ['#FF6B6B', '#FFD447', '#5689FF', '#29C780', '#A66CFF', '#FF8A3D', '#17BEBB', '#14151D'];
  var CH = {};
  function charSvg(seed) {
    if (CH[seed]) return CH[seed];
    var R = E.seeded(seed), pk = function (a) { return a[Math.floor(R() * a.length)]; };
    var O = '#14151D', S = ' stroke="' + O + '" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"';
    var sk = pk(SKIN), hc = pk(HAIRC), sh = pk(PAL), ac = pk(ACCC), hair = Math.floor(R() * 8), eyes = Math.floor(R() * 4), mouth = Math.floor(R() * 5), acc = Math.floor(R() * 10), brows = R() < .45, blush = R() < .5;
    var back = '', front = '', A = '';
    if (hair === 2) back = '<path d="M21 46c-5 22-2 36 5 44h48c7-8 10-22 5-44z" fill="' + hc + '"' + S + '/>';
    if (hair === 4) back = '<circle cx="50" cy="40" r="31" fill="' + hc + '"' + S + '/>';
    var HF = ['M24 45c-2-18 11-29 26-29s28 10 26 29c-7-8-15-12-26-12s-19 4-26 12z',
      'M23 45c0-11 4-19 10-23l1-9 7 6 6-10 6 9 7-7 2 9c6 5 10 13 10 25-7-9-15-12-27-12s-20 3-28 12z',
      'M24 47c-1-19 12-30 26-30s27 10 26 30c-11-2-20-10-24-19-6 11-16 17-28 19z',
      'M24 45c-2-18 11-29 26-29s28 10 26 29c-7-8-15-12-26-12s-19 4-26 12z',
      'M25 42c3-12 13-18 25-18s22 6 25 18c-8-5-16-7-25-7s-17 2-25 7z',
      'M24 46c-2-17 10-29 27-29 15 0 27 10 25 27-12-4-22-12-26-20-4 10-14 18-26 22z',
      'M42 25l2-15 6 7 6-7 2 15z', ''][hair];
    if (HF) front = '<path d="' + HF + '" fill="' + hc + '"' + S + '/>';
    if (hair === 3) front = '<circle cx="50" cy="14" r="9" fill="' + hc + '"' + S + '/>' + front;
    var EY = ['<ellipse cx="40" cy="48" rx="6" ry="7" fill="#fff"' + S + '/><ellipse cx="60" cy="48" rx="6" ry="7" fill="#fff"' + S + '/><circle cx="42.5" cy="49" r="3" fill="' + O + '"/><circle cx="62.5" cy="49" r="3" fill="' + O + '"/>',
      '<circle cx="40" cy="48" r="3.600" fill="' + O + '"/><circle cx="60" cy="48" r="3.600" fill="' + O + '"/>',
      '<path d="M34 49q6-7 12 0M54 49q6-7 12 0" fill="none"' + S + '/>',
      '<ellipse cx="40" cy="48" rx="6" ry="7" fill="#fff"' + S + '/><ellipse cx="60" cy="48" rx="6" ry="7" fill="#fff"' + S + '/><circle cx="37.5" cy="49" r="3" fill="' + O + '"/><circle cx="57.5" cy="49" r="3" fill="' + O + '"/>'][eyes];
    var MO = ['<path d="M42 61q8 8 16 0" fill="none"' + S + '/>', '<path d="M40 59h20q-1 10-10 10t-10-10z" fill="#fff"' + S + '/>', '<ellipse cx="50" cy="63" rx="4" ry="5" fill="' + O + '"/>',
      '<path d="M43 63q8 3 15-4" fill="none"' + S + '/>', '<path d="M41 60q9 6 18 0q-9 12-18 0z" fill="#F23948"' + S + '/>'][mouth];
    if (acc === 4) EY = '<path d="M30 45h40"' + S + '/><rect x="31" y="42" width="17" height="11" rx="4" fill="' + O + '"/><rect x="52" y="42" width="17" height="11" rx="4" fill="' + O + '"/>';
    if (acc === 5) front = '<path d="M23 40c1-15 13-23 27-23s26 8 27 23z" fill="' + ac + '"' + S + '/><path d="M50 38h33c2 4 0 7-4 7H50z" fill="' + ac + '"' + S + '/>';
    if (acc === 6) A = '<path d="M24 37q26-11 52 0l-1 7q-25-10-50 0z" fill="' + ac + '"' + S + '/>';
    if (acc === 7) front = '<path d="M22 41c0-18 12-27 28-27s28 9 28 27z" fill="' + ac + '"' + S + '/><rect x="20" y="36" width="60" height="9" rx="4.500" fill="' + ac + '"' + S + '/><circle cx="50" cy="12" r="5" fill="' + ac + '"' + S + '/>';
    if (acc === 8) A = '<circle cx="40" cy="48" r="9" fill="none"' + S + '/><circle cx="60" cy="48" r="9" fill="none"' + S + '/><path d="M49 48h2"' + S + '/>';
    if (acc === 9) A = '<path d="M41 80l-7-5v10zM59 80l7-5v10z" fill="' + ac + '"' + S + '/><circle cx="50" cy="80" r="3.500" fill="' + ac + '"' + S + '/>';
    var svg = '<svg viewBox="0 0 100 100" aria-hidden="true">' + back + '<path d="M43 64v12h14V64" fill="' + sk + '"' + S + '/><path d="M13 104c1-18 16-28 37-28s36 10 37 28z" fill="' + sh + '"' + S + '/>' +
      '<circle cx="24" cy="50" r="6" fill="' + sk + '"' + S + '/><circle cx="76" cy="50" r="6" fill="' + sk + '"' + S + '/><ellipse cx="50" cy="46" rx="26" ry="27" fill="' + sk + '"' + S + '/>' + front +
      (brows && acc !== 4 ? '<path d="M34 38q6-3 11 0M55 38q6-3 11 0" fill="none"' + S + '/>' : '') + EY + (blush ? '<circle cx="32" cy="58" r="4" fill="#FF7B8A" opacity=".6"/><circle cx="68" cy="58" r="4" fill="#FF7B8A" opacity=".6"/>' : '') + MO + A + '</svg>';
    return (CH[seed] = svg);
  }
  function pseed(i) { return 7919 * (i + 1) + 104729 * (P.av[i] || 0) + 13; }
  var CPAL = PAL.filter(function (c) { return ['#FF6B6B', '#FF5D8F', '#F783AC'].indexOf(c) < 0; }); // no reds: a red card must only ever mean impostor
  function pcol(i) { return CPAL[(i * 5 + (P.av[i] || 0) * 3) % CPAL.length]; }
  function avatar(i, name, cls) { return '<span class="av ' + (cls || '') + '" style="--pc:' + pcol(i) + '" aria-hidden="true">' + charSvg(pseed(i)) + '</span>'; }
  /* the mascot: a blob in a cheap disguise (hat, glasses, fake moustache). mode: idle | sneak (your card says impostor) | busted (civilians win) | party (impostor wins) */
  function mascot(body, mode, stamp) {
    mode = mode || 'idle';
    var O = '#14151D', S = ' stroke="' + O + '" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"', s4 = ' stroke="' + O + '" stroke-width="4.500" stroke-linejoin="round"';
    var big = '<path d="M76 145h48q-4 28-24 28t-24-28z" fill="' + O + '"' + S + '/><path d="M89 164q11-9 22 0q-11 8-22 0z" fill="#FF6B7A"/>';
    var mouth = {
      idle: '<path d="M86 151q14 9 28 0" fill="none"' + S + '/>',
      sneak: '<path d="M82 150q22 9 36-9" fill="none"' + S + '/>',
      happy: '<path d="M78 145h44q-4 25-22 25t-22-25z" fill="' + O + '"' + S + '/><path d="M90 163q10-8 20 0q-10 7-20 0z" fill="#FF6B7A"/>',
      wave: '<path d="M80 146q20 18 40 0" fill="none"' + S + '/>',
      wink: '<path d="M82 148q20 16 38-4" fill="none"' + S + '/>',
      think: '<path d="M88 156q9-5 22 0" fill="none"' + S + '/>',
      shock: '<ellipse cx="100" cy="160" rx="13" ry="17" fill="' + O + '"/>',
      sleep: '<circle cx="100" cy="157" r="6" fill="' + O + '"/>',
      nervous: '<path d="M80 156q5-7 10 0t10 0t10 0t10 0" fill="none"' + S + '/>',
      busted: '<ellipse cx="100" cy="156" rx="10" ry="13" fill="' + O + '"/>',
      laugh: big, party: big
    }[mode] || '';
    var brows = mode === 'sneak' || mode === 'party' ? '<path d="M50 60l36 14M150 60l-36 14" fill="none"' + S + '/>'
      : mode === 'busted' || mode === 'nervous' ? '<path d="M52 70q18-16 34-5M148 70q-18-16-34-5" fill="none"' + S + '/>'
      : mode === 'shock' ? '<path d="M52 56q18-14 34-4M148 56q-18-14-34-4" fill="none"' + S + '/>'
      : mode === 'think' ? '<path d="M54 66q16-8 32 2M116 62q16-12 32-4" fill="none"' + S + '/>' : '';
    var pr = mode === 'busted' || mode === 'shock' ? 5 : mode === 'nervous' ? 6 : 9;
    var hand = function (c, x, y) { return '<circle class="' + c + '" cx="' + x + '" cy="' + y + '" r="13" fill="' + body + '"' + s4 + '/>'; };
    var H = {
      sneak: [hand('m-hl', 82, 170), hand('m-hr', 118, 170)], party: [hand('m-hl', 26, 74), hand('m-hr', 174, 74)], happy: [hand('m-hl', 26, 74), hand('m-hr', 174, 74)],
      shock: [hand('m-hl', 24, 80), hand('m-hr', 176, 80)], wave: [hand('m-hl', 28, 142), hand('m-hr', 176, 70)], think: [hand('m-hl', 28, 142), hand('m-hr', 140, 176)],
      laugh: [hand('m-hl', 62, 178), hand('m-hr', 138, 178)], nervous: [hand('m-hl', 88, 176), hand('m-hr', 112, 176)]
    }[mode] || [hand('m-hl', 28, 142), hand('m-hr', 172, 142)];
    var fx = '', sweat = '<path class="m-sw" d="M160 62c7 9 9 15 4 19s-12 0-10-7z" fill="#74C0FC"' + s4 + '/><path class="m-sw" style="animation-delay:1.5s" d="M40 70c6 8 8 13 4 16s-11 0-9-6z" fill="#74C0FC"' + s4 + '/>';
    if (mode === 'busted') fx = sweat + (stamp ? '<g class="m-stamp"><rect x="38" y="126" width="124" height="40" rx="10" fill="#fff" stroke="#F23948" stroke-width="7"/><text x="100" y="156" text-anchor="middle" font-size="26" fill="#F23948">' + esc(stamp) + '</text></g>' : '');
    if (mode === 'nervous') fx = sweat;
    var star = function (x, y, sc, d) { return '<path class="m-spk" style="animation-delay:' + d + 's" d="M' + x + ' ' + (y - 12 * sc) + 'l' + 3.5 * sc + ' ' + 8.5 * sc + ' ' + 8.5 * sc + ' ' + 3.5 * sc + '-' + 8.5 * sc + ' ' + 3.5 * sc + '-' + 3.5 * sc + ' ' + 8.5 * sc + '-' + 3.5 * sc + '-' + 8.5 * sc + '-' + 8.5 * sc + '-' + 3.5 * sc + ' ' + 8.5 * sc + '-' + 3.5 * sc + 'z" fill="#FFD447" stroke="' + O + '" stroke-width="3"/>'; };
    if (mode === 'party') fx = star(18, 26, 1.2, 0) + star(184, 22, 1, -.35) + star(190, 120, .8, -.6) + star(10, 122, .9, -.15);
    if (mode === 'wink') fx = star(176, 40, .8, 0);
    if (mode === 'happy') fx = '<path class="m-hrt" d="M166 58c-4-6-12-2-8 5l8 7 8-7c4-7-4-11-8-5z" fill="#FF5D8F" stroke="' + O + '" stroke-width="3"/><path class="m-hrt" style="animation-delay:.9s" d="M34 66c-4-6-12-2-8 5l8 7 8-7c4-7-4-11-8-5z" fill="#FF5D8F" stroke="' + O + '" stroke-width="3"/>';
    if (mode === 'think') fx = '<circle class="m-th" cx="158" cy="44" r="5" fill="#fff"' + s4 + '/><circle class="m-th" style="animation-delay:.25s" cx="172" cy="28" r="7" fill="#fff"' + s4 + '/><circle class="m-th" style="animation-delay:.5s" cx="188" cy="10" r="9" fill="#fff"' + s4 + '/>';
    if (mode === 'sleep') fx = '<text class="m-z" x="150" y="48" font-size="26" fill="#fff" stroke="' + O + '" stroke-width="2.500">z</text><text class="m-z" style="animation-delay:.8s" x="168" y="30" font-size="34" fill="#fff" stroke="' + O + '" stroke-width="2.500">Z</text>';
    if (mode === 'shock') fx = '<path class="m-zap" d="M30 30l14 14M170 30l-14 14M14 96h18M186 96h-18" fill="none"' + S + '/>';
    if (mode === 'laugh') fx = '<path class="m-sw" d="M50 112c5 7 7 12 3 15s-10 0-8-5z" fill="#74C0FC"' + s4 + '/><path class="m-sw" style="animation-delay:.4s" d="M150 112c-5 7-7 12-3 15s10 0 8-5z" fill="#74C0FC"' + s4 + '/>';
    var shades = mode === 'party' ? '<g class="m-shades"><path d="M46 84h108" fill="none"' + S + '/><rect x="50" y="80" width="46" height="30" rx="12" fill="' + O + '"/><rect x="104" y="80" width="46" height="30" rx="12" fill="' + O + '"/><path d="M60 88l10-6M114 88l10-6" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>' : '';
    var wl = '<circle cx="74" cy="96" r="22" fill="#fff"' + S + '/>', wr = '<circle cx="126" cy="96" r="22" fill="#fff"' + S + '/>', bridge = '<path d="M96 95h8"' + S + '/>';
    var pup = function (x) { return '<circle cx="' + x + '" cy="99" r="' + pr + '" fill="' + O + '"/><circle cx="' + (x + 3) + '" cy="95" r="2.600" fill="#fff"/>'; };
    var eyes;
    if (mode === 'happy' || mode === 'laugh') eyes = wl + wr + bridge + '<path d="M63 101q11-13 22 0M115 101q11-13 22 0" fill="none"' + S + '/>';
    else if (mode === 'sleep') eyes = '<path d="M52 96q22 14 44 0M104 96q22 14 44 0" fill="none"' + S + '/>' + bridge;
    else if (mode === 'wink') eyes = wl + bridge + '<g class="m-pup"><g>' + pup(78) + '</g></g><path d="M104 100q22-16 44 0" fill="none"' + S + '/>';
    else eyes = wl + wr + bridge + '<g class="m-pup"><g>' + pup(78) + pup(130) + '</g></g>';
    return '<svg class="mas mascot ' + mode + '" viewBox="0 0 200 200" role="img" aria-label="Fake It mascot">' +
      '<ellipse class="m-sh" cx="100" cy="192" rx="52" ry="7" fill="rgba(0,0,0,.25)"/>' + fx.replace(/<g class="m-stamp">[\s\S]*<\/g>/, '') +
      '<g class="m-all">' + H[0] + H[1] +
      '<path d="M100 40c44 0 74 32 74 78 0 44-30 68-74 68s-74-24-74-68c0-46 30-78 74-78z" fill="' + body + '"' + S + '/>' +
      '<ellipse cx="54" cy="130" rx="10" ry="6" fill="#FF7B8A" opacity=".55"/><ellipse cx="146" cy="130" rx="10" ry="6" fill="#FF7B8A" opacity=".55"/>' +
      '<g class="m-eyes">' + eyes + '</g>' + brows + shades + mouth +
      '<path class="m-st" d="M60 126c14-16 28-8 40-4 12-4 26-12 40 4-8 20-24 14-40 10-16 4-32 10-40-10z" fill="' + O + '"/>' +
      '<g class="m-hat"><ellipse cx="100" cy="50" rx="60" ry="10" fill="#33364D"' + s4 + '/><path d="M62 47c-2-24 16-38 38-38s40 14 38 38z" fill="#33364D"' + s4 + '/><path d="M64 36h72v9H64z" fill="#F23948"/></g>' +
      '</g>' + (fx.match(/<g class="m-stamp">[\s\S]*<\/g>/) || [''])[0] + '</svg>';
  }

  /* ---------- sound / haptics / wake lock ---------- */
  var AC = null;
  function beep(f, d, ty, v, at) { if (!P.sound) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + (at || 0); o.type = ty || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(v || .08, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g); g.connect(AC.destination); o.start(s); o.stop(s + d + .02); } catch (e) { } }
  var SFX = { tap: function () { beep(520, .07, 'triangle'); }, reveal: function () { beep(440, .12, 'triangle'); beep(660, .12, 'triangle', .07, .08); }, pass: function () { beep(330, .09, 'triangle'); }, tick: function () { beep(900, .04, 'square', .03); },
    pop: function () { beep(700, .07, 'triangle', .07); beep(1050, .09, 'triangle', .06, .06); }, whoosh: function () { beep(300, .12, 'sine', .05); beep(600, .14, 'sine', .05, .05); },
    alarm: function () { [0, .25, .5].forEach(function (a) { beep(880, .18, 'square', .06, a); }); }, win: function () { [523, 659, 784, 1046].forEach(function (f, i) { beep(f, .2, 'triangle', .07, i * .1); }); }, lose: function () { beep(300, .25, 'sawtooth', .05); beep(220, .4, 'sawtooth', .05, .2); } };
  function sfx(n) { try { SFX[n](); } catch (e) { } }
  function vib(p) { if (P.haptic && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } }
  function toast(msg) { try { var o = document.querySelector('.toast'); if (o) o.remove(); var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg; document.body.appendChild(d); setTimeout(function () { d.classList.add('out'); }, 1700); setTimeout(function () { d.remove(); }, 2100); } catch (e) { } }
  function lines(k) { return t(k).split('|'); }
  function pickLine(k, not) { var a = lines(k), x; do { x = a[Math.floor(Math.random() * a.length)]; } while (a.length > 1 && x === not); return x; }
  var wl = null;
  function wake(on) { try { if (on && P.awake && navigator.wakeLock && !wl) navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }).catch(function () { }); else if (!on && wl) { wl.release(); wl = null; } } catch (e) { } }
  function secure(on) { try { var pl = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Privacy; if (pl) pl.setSecure({ value: !!on }); } catch (e) { } }
  function reduced() { return P.motion || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ---------- game state ---------- */
  var phase = 'home', G = null, from = 'home', token = 0, timers = [], sess = load(SS, null);
  function persist() {
    if (!G || ['reveal', 'ready', 'discussion', 'voting', 'accusation', 'finalguess', 'results'].indexOf(phase) < 0) return;
    save(SS, { phase: phase, G: { players: G.players, round: G.round, ri: G.ri, ballots: G.ballots, vi: G.vi, clock: G.clock && G.clock.save(), vclock: G.vclock && G.vclock.save(), guess: G.guess, statsApplied: G.statsApplied, tally: G.tally, outcome: G.outcome, boardApplied: G.boardApplied, roundPts: G.roundPts, roundNo: G.roundNo, out: G.out, elimResult: G.elimResult, trapDone: G.trapDone } });
    sess = true;
  }
  function clearSession() { try { localStorage.removeItem(SS); } catch (e) { } sess = null; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; token++; }
  function later(fn, ms) { timers.push(setTimeout(fn, reduced() ? 0 : ms)); }

  function go(to, force) {
    if (!force && !E.canGo(phase, to)) { console.warn('invalid transition', phase, to); return false; }
    if (to === 'categories' && phase !== 'pack') catFrom = phase;
    clearTimers(); from = phase; phase = to; modal = null;
    secure(to === 'reveal' || to === 'voting'); wake(to === 'discussion' || to === 'voting' || to === 'reveal');
    persist(); render(); return true;
  }
  var modal = null, catFrom = 'home';
  function lobbyNames() { return P.names; }
  function modePill() { return '<button class="pill mpill" data-a="to-modes">' + ico(MODE_ICON[P.mode] || 'eye') + '<span><small>' + t('modes') + '</small><b>' + t('mode_' + (P.mode || 'classic')) + '</b></span>' + ico('back').replace('class="i"', 'class="i fl"') + '</button>'; }

  /* ---------- rendering ---------- */
  var VIEW = {};
  function render(keep) {
    var h = (VIEW[phase] || VIEW.home)();
    root.innerHTML = h + (modal ? modalHtml() : '');
    if (keep) { var s = root.querySelector('.scr'); if (s) s.style.animation = 'none'; }
    var post = POST[phase]; if (post) post();
    document.documentElement.lang = P.lang; document.body.dataset.rot = t('rotate');
  }
  function modalHtml() { return '<div class="modal" role="dialog" aria-modal="true"><div class="box"><h3>' + modal.title + '</h3><p>' + modal.text + '</p><button class="btn ' + (modal.cls || 'r') + '" data-a="mok">' + modal.ok + '</button><button class="btn" data-a="mno">' + modal.no + '</button></div></div>'; }
  function top(title, backAct, right) { return '<div class="top"><button class="ib" data-a="' + (backAct || 'back') + '" aria-label="' + t('back') + '">' + ico('back') + '</button><h2>' + title + '</h2>' + (right || '') + '</div>'; }

  /* HOME */
  var homeSeeds = [31, 77, 123], homeLine = null, homeMood = 'idle', pokes = 0;
  function partyReady() { return P.names.length >= 3 && P.names.every(function (n) { return n.trim(); }) && !namesErr().some(Boolean); }
  function homeCard(k, seed, col, tag) { return '<div class="lt"><button class="tc" data-a="reroll" data-k="' + k + '" style="--pc:' + col + '" aria-label="' + t('avatar') + '">' + charSvg(seed) + '</button><span class="tag">' + tag + '</span></div>'; }
  VIEW.home = function () {
    var st = P.stats, w = P.lang === 'bg' ? 'ПИЦА' : 'PIZZA';
    homeLine = homeLine || t('tapMe'); homeMood = 'idle';
    var lp = '';
    if (partyReady()) {
      var n = P.names.length, show = Math.min(n, 3);
      lp = '<div class="lp"><div class="lpav">' + P.names.slice(0, show).map(function (nm, i) { return avatar(i, nm); }).join('') + (n > show ? '<span class="more">+' + (n - show) + '</span>' : '') + '</div>' +
        '<div class="lpt"><small>' + t('lastParty') + '</small><b>' + t('playersN', { n: n }) + '</b></div><button class="btn sm y" data-a="quick">' + ico('bolt') + t('qstart') + '</button></div>';
    }
    return '<div class="scr home"><div class="qfloat" aria-hidden="true"><i>?</i><i>?</i><i>?</i><i>?</i><i>?</i><i>?</i></div>' +
      '<div class="htop"><button class="hchip" data-a="qlang" aria-label="' + t('sLang') + '"><b' + (P.lang === 'en' ? ' class="on"' : '') + '>EN</b><b' + (P.lang === 'bg' ? ' class="on"' : '') + '>BG</b></button><span style="flex:1"></span><button class="ib hs" data-a="qsound" aria-label="' + t('sSound') + '" aria-pressed="' + !!P.sound + '">' + ico(P.sound ? 'snd' : 'mute') + '</button></div>' +
      '<div class="logo" aria-label="Fake It"><span>FAKE</span><b>IT</b></div>' +
      '<div class="hero"><div class="bub" id="bub" aria-live="polite">' + esc(homeLine) + '</div>' +
      '<div class="lineup">' + homeCard(0, homeSeeds[0], '#5689FF', w) + homeCard(1, homeSeeds[1], '#FFD447', w) +
      '<div class="lt mc"><button class="tc" data-a="poke" style="--pc:#29C780" aria-label="' + t('tapMe') + '"><span id="hm">' + mascot('#FFD447', 'wave') + '</span></button><span class="tag imp">???</span></div>' +
      homeCard(2, homeSeeds[2], '#A66CFF', w) + '</div></div>' +
      '<p class="tag2l">' + t('tag') + '</p><div class="sp"></div>' +
      '<div class="hbtns">' + lp + (sess ? '<button class="btn y" data-a="cont">' + ico('play') + t('cont') + '</button>' : '') +
      modePill() + '<button class="btn g big" data-a="play">' + ico('play') + t('play') + '</button><div class="grid2">' +
      '<button class="mini" data-a="to-howto">' + ico('help') + t('how') + '</button><button class="mini" data-a="to-categories">' + ico('grid') + t('cats') + '<em>' + P.selected.length + '</em></button>' +
      '<button class="mini" data-a="to-settings">' + ico('gear') + t('settings') + '</button><button class="mini" data-a="to-stats">' + ico('chart') + t('stats') + (st.games ? '<em>' + st.games + '</em>' : '') + '</button></div></div>' +
      (st.games ? '<div class="statline"><span>' + t('civW') + ' <b>' + st.civWins + '</b></span><span>' + t('impW') + ' <b>' + st.impWins + '</b></span></div>' : '') +
      '<div class="ver">v' + VERSION + ' · offline</div></div>';
  };
  function homeTalk(line) { var b = document.getElementById('bub'); if (!b) return; homeLine = line; b.textContent = line; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
  function homeMascot(mood, back) {
    var h = document.getElementById('hm'); if (!h) return; homeMood = mood;
    h.innerHTML = mood === 'spin' ? mascot('#FFD447', 'idle').replace('mascot idle', 'mascot idle spin') : mascot('#FFD447', mood);
    if (back) later(function () { if (phase === 'home' && homeMood === mood) homeMascot('idle'); }, back);
  }
  function homeLoop() { if (phase !== 'home' || reduced()) return; timers.push(setTimeout(function () { if (phase !== 'home') return; homeTalk(pickLine('mLines', homeLine)); homeLoop(); }, 6500)); }
  var POST = {};
  POST.home = function () { later(function () { if (phase === 'home' && homeMood === 'idle') homeMascot('idle'); }, 1600); homeLoop(); };

  /* LOBBY */
  var touched = {}, tried = false;
  function namesErr() { return E.validateNames(P.names); }
  function rowsHtml() {
    var errs = namesErr(), n = P.names.length;
    return P.names.map(function (nm, i) {
      var e = (touched[i] || tried) ? errs[i] : null;
      return '<div class="prow"><button class="av-btn" data-a="avc" data-i="' + i + '" aria-label="' + t('avatar') + '">' + avatar(i, nm) + '</button>' +
        '<input class="pin' + (e ? ' bad' : '') + '" data-i="' + i + '" value="' + esc(nm) + '" maxlength="16" placeholder="' + t('playerN', { n: i + 1 }) + '" aria-label="' + t('name') + ' ' + (i + 1) + '" autocomplete="off" autocapitalize="words" enterkeyhint="' + (i === n - 1 ? 'done' : 'next') + '">' +
        (n > 3 ? '<button class="ib" data-a="rm" data-i="' + i + '" aria-label="' + t('remove') + '">' + ico('x') + '</button>' : '') + '</div><div class="perr" data-e="' + i + '" role="alert">' + (e ? t(e === 'empty' ? 'errEmpty' : 'errDup') : '') + '</div>';
    }).join('');
  }
  function lobbyHint() {
    if (!P.selected.length) return '<span class="err">' + t('needCat') + '</span>';
    if (tried && namesErr().some(Boolean)) return '<span class="err">' + t('fixNames') + '</span>';
    return t('playersN', { n: P.names.length }) + ' · ' + t('catsN', { n: P.selected.length }) + (P.mode === 'undercover' ? ' · ' + t('mUnder') : '') + (wordLang() === 'bg' ? ' · ' + t('wBgShort') : '');
  }
  VIEW.lobby = function () {
    var n = P.names.length;
    return '<div class="scr">' + top(t('party'), 'home') + '<div class="stepper"><button class="ib" data-a="dec" aria-label="' + t('dec') + '"' + (n <= 3 ? ' disabled style="opacity:.4"' : '') + '>' + ico('minus') + '</button>' +
      '<div class="n" aria-live="polite">' + n + '<small>' + t('players') + '</small></div><button class="ib" data-a="inc" aria-label="' + t('inc') + '"' + (n >= 22 ? ' disabled style="opacity:.4"' : '') + '>' + ico('plus') + '</button></div>' +
      '<div class="chips" style="margin-bottom:10px">' + [3, 4, 5, 6, 8, 10, 12, 16, 22].map(function (k) { return '<button class="chip' + (k === n ? ' on' : '') + '" data-a="setn" data-n="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
      '<div class="crow" style="margin-bottom:8px"><button class="btn sm" data-a="pshuf">' + ico('shuf') + t('shuffleOrder') + '</button><button class="btn sm" data-a="pclearq">' + ico('x') + t('clearNames') + '</button></div>' +
      '<div class="chips pre groups">' + (P.groups || []).map(function (g, i) { return '<span class="chip setup"><button data-a="loadgroup" data-i="' + i + '">' + ico('users') + ' ' + esc(g.name) + '</button><button class="x" data-a="delgroupq" data-i="' + i + '" aria-label="' + t('del') + '">' + ico('x') + '</button></span>'; }).join('') + '<button class="chip" data-a="savegroup">' + ico('plus') + t('saveGroup') + '</button></div>' +
      (E.maxImpostors(n) > 1 ? '<div class="limp"><span>' + t('sImp') + '</span>' + segs('imp', (function () { var a = []; for (var k = 1; k <= Math.min(3, E.maxImpostors(n)); k++) a.push(k); return a; })(), String) + '</div>' : '') +
      modePill() + '<button class="pill" data-a="to-categories" style="text-align:left">' + t('cats') + '<span>' + t('catsSel', { n: P.selected.length, m: allCats('en').length }) + ' ' + ico('chev') + '</span></button>' +
      '<div class="scroll" id="plist">' + rowsHtml() + '</div><div class="foot"><div class="hint" id="lhint">' + lobbyHint() + '</div><button class="btn g big" data-a="startgame">' + t('start') + '</button></div></div>';
  };
  POST.lobby = function () {
    var l = document.getElementById('plist'); if (!l) return;
    l.addEventListener('input', function (e) { var i = +e.target.dataset.i; if (isNaN(i)) return; P.names[i] = e.target.value; savePrefs(); live(); });
    l.addEventListener('focusout', function (e) { var i = +e.target.dataset.i; if (!isNaN(i)) { touched[i] = true; live(); } });
    l.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !e.target.classList.contains('pin')) return; e.preventDefault(); var all = l.querySelectorAll('.pin'), i = +e.target.dataset.i; if (all[i + 1]) all[i + 1].focus(); else e.target.blur(); });
    l.addEventListener('focusin', function (e) { var el = e.target; setTimeout(function () { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { } }, 250); });
  };
  function live() { // update errors without re-rendering (keeps keyboard + caret)
    var errs = namesErr();
    root.querySelectorAll('.pin').forEach(function (inp) { var i = +inp.dataset.i, e = (touched[i] || tried) ? errs[i] : null; inp.classList.toggle('bad', !!e); var m = root.querySelector('[data-e="' + i + '"]'); if (m) m.textContent = e ? t(e === 'empty' ? 'errEmpty' : 'errDup') : ''; });
    var h = document.getElementById('lhint'); if (h) h.innerHTML = lobbyHint();
    root.querySelectorAll('.av-btn').forEach(function (b) { var i = +b.dataset.i; b.innerHTML = avatar(i, P.names[i]); });
  }
  function setN(n) { P.names = E.resizeNames(P.names, n); savePrefs(); render(true); }

  /* CATEGORIES */
  var q = '', favOnly = false;
  function catRows() {
    var ql = q.trim().toLowerCase();
    var list = allCats(wordLang()).filter(function (c) { return (!ql || c.name.toLowerCase().indexOf(ql) >= 0 || (c.bg || '').toLowerCase().indexOf(ql) >= 0) && (!favOnly || P.fav.indexOf(c.id) >= 0); });
    function rank(c) { return (c.custom ? 2 : 0) + (P.fav.indexOf(c.id) >= 0 ? 1 : 0); }
    list.sort(function (a, b) { return rank(b) - rank(a); });
    if (!list.length) return '<div class="empty" style="grid-column:1/-1">' + mascot('#FFD447', 'think') + '<p class="hint">' + t('none') + '</p></div>';
    return list.map(function (c) {
      var on = P.selected.indexOf(c.id) >= 0, fv = P.fav.indexOf(c.id) >= 0;
      return '<div class="cw"><button class="row' + (on ? ' on' : '') + '" style="--cc:' + c.color + '" data-a="tc" data-id="' + c.id + '" role="checkbox" aria-checked="' + on + '"><span class="tile">' + cico(c) + '</span><span class="nm">' + esc(catName(c)) + (c.custom ? ' <em class="badge">' + t('custom') + '</em>' : '') + '<small>' + (c.custom ? t('words', { n: c.words.length }) : t('wordsNew', { n: c.words.length, f: c.words.filter(function (w) { return !P.used[w[0]]; }).length })) + '</small></span><span class="chk">' + ico('check') + '</span></button>' +
        (c.custom ? '<button class="star" data-a="editpack" data-id="' + c.id + '" aria-label="' + t('editPack') + ': ' + esc(c.name) + '">' + ico('pen') + '</button></div>' :
        '<button class="star' + (fv ? ' on' : '') + '" data-a="fv" data-id="' + c.id + '" aria-label="' + t('fav') + ': ' + esc(catName(c)) + '" aria-pressed="' + fv + '">' + ico('star') + '</button></div>');
    }).join('');
  }
  function catCount() { var w = 0, all = allCats('en'); all.forEach(function (c) { if (P.selected.indexOf(c.id) >= 0) w += c.words.length; }); return t('catsSel', { n: P.selected.length, m: all.length }) + ' · ' + t('words', { n: w }); }
  function presetOn(k) { var ids = k === 'all' ? allCats('en').map(function (c) { return c.id; }) : PRESETS[k]; return ids.length === P.selected.length && ids.every(function (id) { return P.selected.indexOf(id) >= 0; }); }
  function presetRow() { return '<div class="chips pre" role="group" aria-label="' + t('presets') + '">' + [['everyday', 'pEveryday'], ['party', 'pParty'], ['kids', 'pKids'], ['bg', 'pBg'], ['nerd', 'pNerd'], ['all', 'pAll']].map(function (x) { return '<button class="chip' + (presetOn(x[0]) ? ' on' : '') + '" data-a="preset" data-p="' + x[0] + '">' + t(x[1]) + '</button>'; }).join('') + '</div>'; }
  VIEW.categories = function () {
    return '<div class="scr">' + top(t('cats'), 'back') + '<div id="prerow">' + presetRow() + '</div>' + '<input class="search" id="q" type="search" placeholder="' + t('search') + '" value="' + esc(q) + '" aria-label="' + t('search') + '"><div class="crow"><button class="btn sm" style="flex:1" data-a="call">' + t('selAll') + '</button><button class="btn sm" style="flex:1" data-a="cnone">' + t('deselAll') + '</button></div>' +
      '<div class="crow"><button class="btn sm y" style="flex:1" data-a="cmix">' + t('shuffleAll') + '</button><button class="btn sm' + (favOnly ? ' b' : '') + '" style="flex:1" data-a="cfav">' + ico('star') + t('favOnly') + '</button></div>' +
      '<div class="crow"><button class="btn sm b" style="flex:1" data-a="newpack">' + ico('plus') + t('newPack') + '</button></div>' +
      '<div class="scroll cgrid" id="clist">' + catRows() + '</div><div class="foot"><div class="hint" id="ccount">' + catCount() + '</div></div></div>';
  };
  POST.categories = function () { document.getElementById('q').addEventListener('input', function (e) { q = e.target.value; document.getElementById('clist').innerHTML = catRows(); }); };
  function catRefresh() { savePrefs(); var l = document.getElementById('clist'), st = l ? l.scrollTop : 0; if (l) { l.innerHTML = catRows(); l.scrollTop = st; } var c = document.getElementById('ccount'); if (c) c.textContent = catCount(); var pr = document.getElementById('prerow'); if (pr) pr.innerHTML = presetRow(); }

  /* SETTINGS */
  function segs(key, opts, fmtFn) { return '<div class="chips">' + opts.map(function (o) { return '<button class="chip' + (P[key] === o ? ' on' : '') + '" data-a="set" data-k="' + key + '" data-v="' + o + '">' + fmtFn(o) + '</button>'; }).join('') + '</div>'; }
  function tog(key, label, sub) { return '<div class="set"><button class="sw" data-a="tg" data-k="' + key + '" role="switch" aria-checked="' + !!P[key] + '"><span>' + label + '</span><span class="tg' + (P[key] ? ' on' : '') + '"></span></button>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>'; }
  var mm = function (v) { return t('mins', { n: v / 60000 }); };
  VIEW.settings = function () {
    var mx = E.maxImpostors(P.names.length), imps = []; for (var i = 1; i <= mx; i++) imps.push(i);
    var sec = function (k) { return '<h3 class="sec">' + t(k) + '</h3>'; };
    return '<div class="scr">' + top(t('settings'), 'back') + '<div class="scroll">' +
      sec('secGame') +
      modePill() +
      '<div class="set"><h4>' + t('sHint') + '</h4>' + segs('hint', E.HINT_LEVELS, function (v) { return t(v); }) + '<div class="sub">' + (P.mode === 'undercover' ? t('hintUnder') : t({ easy: 'hEasySub', normal: 'hNormalSub', hard: 'hHardSub', expert: 'hExpertSub' }[P.hint] || 'hNormalSub')) + '</div></div>' +
      '<div class="set"><h4>' + t('sImp') + '</h4>' + segs('imp', imps, String) + '<div class="sub">' + t('playersN', { n: P.names.length }) + '</div></div>' +
      tog('fair', t('sFair'), t('sFairSub')) + tog('final', t('sFinal')) + tog('starter', t('sStarter')) +
      sec('secTime') +
      '<div class="set"><h4>' + t('sTalk') + '</h4>' + segs('talkMs', [60000, 90000, 120000, 180000, 300000], mm) + '</div>' +
      '<div class="set"><h4>' + t('sVote') + '</h4>' + segs('voteMs', [60000, 120000, 180000, 300000], mm) + '</div>' +
      '<div class="set"><h4>' + t('sGuessT') + '</h4>' + segs('guessMs', [5000, 10000, 15000, 20000], function (v) { return t('secs', { n: v / 1000 }); }) + '</div>' +
      sec('secFeel') + tog('sound', t('sSound')) + tog('haptic', t('sHaptic')) + tog('motion', t('sMotion')) + tog('awake', t('sAwake')) +
      sec('secLang') +
      '<div class="set"><h4>' + t('sLang') + '</h4><div class="chips"><button class="chip' + (P.lang === 'en' ? ' on' : '') + '" data-a="lang" data-v="en">English</button><button class="chip' + (P.lang === 'bg' ? ' on' : '') + '" data-a="lang" data-v="bg">Български</button></div></div>' +
      '<div class="set"><h4>' + t('sWords') + '</h4><div class="chips"><button class="chip' + (wordLang() === 'en' ? ' on' : '') + '" data-a="wlang" data-v="en">English</button><button class="chip' + (wordLang() === 'bg' ? ' on' : '') + '" data-a="wlang" data-v="bg">Български</button></div><div class="sub">' + t('wNote') + '</div></div>' +
      sec('secLook') +
      '<div class="set"><h4>' + t('sTheme') + '</h4>' + segs('theme', ['dark', 'light', 'auto'], function (v) { return t(v); }) + '</div>' +
      '<div class="set"><h4>' + t('sSize') + '</h4>' + segs('size', ['n', 'l'], function (v) { return t(v === 'n' ? 'sizeN' : 'sizeL'); }) + '</div>' +
      sec('secData') + tog('track', t('sTrack')) +
      '<div class="set"><button class="btn sm" style="width:100%" data-a="resetwordsq">' + ico('trash') + t('resetWords') + '</button><div class="sub">' + t('resetWordsSub') + '</div></div>' +
      sec('secAbout') + '<div class="set about">' + mascot('#FFD447', 'wink') + '<span>' + t('about', { v: VERSION }) + '</span></div></div></div>';
  };

  /* GAME MODES */
  var modeFrom = 'home';
  VIEW.modes = function () {
    var n = P.names.length;
    var cards = MODE_LIST.map(function (m) {
      var ok = E.modeAllowed(m, n), on = P.mode === m;
      return '<button class="mcard' + (on ? ' on' : '') + (ok ? '' : ' off') + '" data-a="pickmode" data-m="' + m + '" aria-pressed="' + on + '"><span class="mi">' + ico(MODE_ICON[m]) + '</span><span class="mt"><b>' + t('mode_' + m) + '</b><small>' + t('mdesc_' + m) + '</small>' +
        (ok ? '' : '<em>' + t('needN', { n: E.MODES[m] }) + '</em>') + '</span></button>' + (on ? modeOpts(m) : '');
    }).join('');
    var goal = '<div class="set"><h4>' + t('sRounds') + '</h4>' + segs('roundsGoal', [0, 3, 5, 10], function (v) { return v ? String(v) : '∞'; }) + '<div class="sub">' + t('sRoundsSub') + '</div></div>';
    var setups = '<div class="set"><h4>' + t('setups') + '</h4><div class="chips">' + (P.setups || []).map(function (x, i) { return '<span class="chip setup"><button data-a="loadsetup" data-i="' + i + '">' + esc(x.name) + '</button><button class="x" data-a="delsetup" data-i="' + i + '" aria-label="' + t('del') + '">' + ico('x') + '</button></span>'; }).join('') +
      '<button class="chip" data-a="savesetup">' + ico('plus') + t('saveSetup') + '</button></div></div>';
    return '<div class="scr">' + top(t('modes'), 'back') + '<div class="scroll">' + cards + goal + setups + '</div><div class="foot"><button class="btn g" data-a="modesdone">' + t('done') + '</button></div></div>';
  };
  function modeOpts(m) { // rules + options of the selected mode (its tutorial)
    var h = '<div class="set mopts"><div class="sub rules">' + t('mrule_' + m) + '</div>';
    if (m === 'double') h += tog('impKnow', t('oImpKnow')) + tog('elim', t('oElim'), t('oElimSub'));
    if (m === 'blind') h += tog('blindCat', t('oBlindCat'));
    if (m === 'mystery') h += '<h4>' + t('oTwistFreq') + '</h4>' + segs('twistFreq', ['low', 'normal', 'high'], function (v) { return t('freq_' + v); });
    return h + '</div>';
  }

  /* CUSTOM WORD PACKS */
  var PK = null, PALP = ['#FFD447', '#29C780', '#5689FF', '#FF6B6B', '#A66CFF', '#17BEBB', '#FF8A3D', '#E56BFF'];
  function packErrors() {
    var res = E.parsePack(PK.text, 'x'), out = [];
    if (!PK.name.trim()) out.push(t('packNameErr'));
    res.errors.forEach(function (e) { out.push(e.code === 'min' ? t('packMin', { n: e.n }) : e.code === 'max' ? t('packMax', { n: e.n }) : t(e.code === 'dup' ? 'packDup' : 'packLeak', { w: esc(e.w) })); });
    return { res: res, list: out };
  }
  VIEW.pack = function () {
    if (!PK) PK = { id: null, name: '', text: '', color: PALP[0] };
    return '<div class="scr">' + top(t(PK.id ? 'editPack' : 'newPack'), 'back') + '<div class="scroll">' +
      '<div class="set"><h4>' + t('packName') + '</h4><input class="pin" id="pkname" maxlength="24" autocomplete="off" value="' + esc(PK.name) + '" placeholder="' + t('packNamePh') + '" aria-label="' + t('packName') + '"></div>' +
      '<div class="set"><h4>' + t('packWords') + '</h4><textarea class="ta" id="pktext" rows="9" placeholder="' + t('packPh') + '" aria-label="' + t('packWords') + '">' + esc(PK.text) + '</textarea><div class="sub">' + t('packHelp') + '</div></div>' +
      '<div class="perr" id="pkerr" role="alert"></div></div>' +
      '<div class="foot"><div class="hint" id="pkcount"></div><button class="btn g" data-a="savepack">' + ico('check') + t('save') + '</button>' + (PK.id ? '<button class="btn" data-a="exportpack">' + ico('share') + t('exportPack') + '</button><button class="btn" data-a="delpackq">' + ico('trash') + t('del') + '</button>' : '') + '</div></div>';
  };
  POST.pack = function () {
    var n = document.getElementById('pkname'), tx = document.getElementById('pktext');
    function upd() { PK.name = n.value; PK.text = tx.value; var e = packErrors(); document.getElementById('pkcount').textContent = t('words', { n: e.res.words.length }); if (PK.tried) document.getElementById('pkerr').innerHTML = e.list.join('<br>'); }
    n.addEventListener('input', upd); tx.addEventListener('input', upd); upd();
  };
  function savePack() {
    PK.tried = true; var e = packErrors();
    if (e.list.length) { document.getElementById('pkerr').innerHTML = e.list.join('<br>'); return; }
    var id = PK.id || ('u' + Date.now().toString(36)), obj = { id: id, name: PK.name.trim().slice(0, 24), color: PK.color, words: E.parsePack(PK.text, id).words, text: PK.text };
    var k = -1; P.custom.forEach(function (p, i) { if (p.id === id) k = i; });
    if (k >= 0) P.custom[k] = obj; else { P.custom.push(obj); if (P.selected.indexOf(id) < 0) P.selected.push(id); }
    savePrefs(); go('categories', true);
  }

  /* STATS */
  VIEW.stats = function () {
    var s = P.stats, aw = E.awards(s), names = { deception: 'aDeception', detective: 'aDetective', suspicious: 'aSuspicious', survivor: 'aSurvivor' };
    var rows = [['games', s.games], ['civW', s.civWins], ['impW', s.impWins], ['caughtN', s.caught], ['escN', s.escaped], ['guessOk', s.guessRight], ['guessNo', s.guessWrong], ['streak', s.best]];
    if (s.games) rows.push(['winRate', Math.round(s.civWins / s.games * 100) + '%'], ['impRate', Math.round(s.impWins / s.games * 100) + '%']);
    return '<div class="scr">' + top(t('stats'), 'back') + '<div class="scroll"><div class="card">' + rows.map(function (r) { return '<div class="kv"><span>' + t(r[0]) + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>' +
      '<h3 style="margin:18px 0 8px">' + t('awards') + '</h3>' + (aw.length ? aw.map(function (a) { return '<div class="set" style="display:flex;justify-content:space-between"><b>' + t(names[a.id]) + '</b><span>' + esc(a.name) + ' · ' + a.value + '</span></div>'; }).join('') : '<div class="empty">' + mascot('#FFD447', 'sleep') + '<p class="hint">' + t('noData') + '</p></div>') +
      '</div><div class="foot"><button class="btn" data-a="resetq">' + ico('trash') + t('reset') + '</button></div></div>';
  };

  /* HOW TO */
  VIEW.howto = function () {
    return '<div class="scr how">' + top(t('how'), 'back') + '<div class="scroll"><div class="howm">' + mascot('#FFD447', 'wave') + '</div>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return '<div class="step"><span class="num">' + i + '</span><div><b>' + t('h' + i + 't') + '</b><span>' + t('h' + i) + '</span></div></div>'; }).join('') + '</div></div>';
  };

  /* ---------- starting a round ---------- */
  function newRound(prev) {
    var players = P.names.map(function (s) { return s.trim().replace(/\s+/g, ' '); });
    var wl = wordLang(), r = E.createRound({ players: players, categories: allCats(wl), selected: P.selected, used: P.used, impostorCount: P.imp, hintLevel: P.hint, opts: { impKnow: P.impKnow, elim: P.elim, blindCat: P.blindCat, twistFreq: P.twistFreq }, pairs: PAIR_IDS, questions: QS, wl: wl, hints: HN, recentHints: P.recentHints || {}, last: prev && prev.last ? prev.last : (G && G.round ? { wordId: G.round.wordId, catId: G.round.catId, starter: G.round.starter, mode: G.round.mode, twist: G.round.twist, modifier: G.round.modifier } : null), randomStarter: P.starter, mode: E.modeAllowed(P.mode, players.length) ? P.mode : 'classic', avoid: P.fair && prev ? prev.impostors : null });
    r.round.wl = wl;
    if (r.round.hint.tags && r.round.hint.tags.length) { P.recentHints = P.recentHints || {}; P.recentHints[r.round.wordId] = r.round.hint.tags[0]; var rk = Object.keys(P.recentHints); if (rk.length > 400) rk.slice(0, rk.length - 400).forEach(function (k) { delete P.recentHints[k]; }); }
    G = { players: players, round: r.round, ri: 0, ballots: players.map(function () { return null; }), vi: 0, clock: null, vclock: null, guess: null, statsApplied: false, tally: null, outcome: null, boardApplied: false, roundPts: null, out: [], elimResult: null, trapDone: false, roundNo: prev ? (prev.roundNo || 1) + 1 : 1 };
    savePrefs(); return true;
  }
  function startGame() {
    tried = true; var bad = namesErr().some(Boolean);
    if (bad || !P.selected.length) { live(); var f = root.querySelector('.pin.bad'); if (f) f.focus(); return; }
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    newRound(); go('reveal');
  }

  function bgInfo(id) { return BGD[id] || null; }
  /* ---------- PRIVATE REVEAL ---------- */
  var rev = { shown: false, drag: null };
  function explainWord(id, wl) { // Bulgarian explanation of the word (+ the English original when playing with Bulgarian words)
    var b = bgInfo(id); if (!b) return '';
    var txt = esc(b[0]) + (wl === 'bg' && ENW[id] ? '<br><small>' + t('inEnglish') + ': ' + esc(ENW[id]) + '</small>' : '');
    return '<button class="xbtn" data-a="explain" aria-expanded="false">' + t(wl === 'bg' ? 'explainW' : 'explain') + '</button><div class="xbox" hidden>' + txt + '</div>';
  }
  var HN = window.FAKEIT_HINTS || { vocab: {}, words: {}, alias: {} };
  function tagLabel(k, lang) { var v = HN.vocab[k]; if (!v) return k; var s = v[(lang || P.lang) === 'bg' ? 1 : 0]; return s.charAt(0).toUpperCase() + s.slice(1); }
  function hintHTML(h, cat, wl) { // what the impostor sees (same text later in the results); clues follow the word language
    if (h.tags && h.tags.length) return h.tags.map(function (k) { return esc(tagLabel(k, wl)); }).join(' <span class="hplus">+</span> ');
    if (h.text) return esc(h.text);
    return h.showCat ? t('impHard', { c: esc(catName(cat)) }) : t('impBlind');
  }
  function explainHint(h, wl) { // English words: the impostor can see the clue in Bulgarian (never the word)
    if (!h.tags || !h.tags.length || wl === 'bg') return '';
    return '<button class="xbtn" data-a="explain" aria-expanded="false">' + t('explain') + '</button><div class="xbox" hidden>' + t('hintBg') + ': ' + h.tags.map(function (k) { return esc(tagLabel(k, 'bg')); }).join(' + ') + '</div>';
  }
  function normHint(h) { // sessions saved by 3.x stored {level, text}
    if (!h) return { level: 'normal', tags: [], text: null, showCat: true };
    if (h.tags) return h;
    return { level: h.level, tags: [], text: h.text || null, showCat: h.level !== 'hard' };
  }
  function faceHtml() {
    var r = G.round, isImp = r.impostors.indexOf(G.ri) >= 0, cat = catOf(r.catId, r.wl), under = r.mode === 'undercover';
    if (r.mode === 'wrongq') { var q = isImp ? r.decoy : r.word; // same card for everyone: nobody is told they have the odd question
      return '<div class="face crew qcard">' + mascot('#fff', 'think') + '<div class="lbl">' + t('yourQ') + '</div><div class="big xs">' + esc(q) + '</div><div class="obj">' + t('objQ') + '</div></div>'; }
    var extra = '';
    if (isImp && r.impKnow && r.impostors.length > 1) extra = '<div class="secret">' + t('partners', { n: esc(r.impostors.filter(function (i) { return i !== G.ri; }).map(function (i) { return G.players[i]; }).join(', ')) }) + '</div>';
    if (!isImp && r.agent === G.ri) extra = '<div class="secret">' + t('agentCard', { n: esc(G.players[r.agentKnows]) }) + '</div>';
    if (!isImp || under) { // in Undercover mode the impostor sees a normal-looking card with a different word
      var word = isImp ? r.decoy : r.word, wid = isImp ? r.decoyId : r.wordId, L = word.length, sz = L > 14 ? 'xs' : L > 9 ? 'sm' : '';
      return '<div class="face crew">' + mascot('#fff', 'happy') + '<div class="lbl">' + t('youCrew') + '</div><div class="big ' + sz + '">' + esc(word) + '</div><div class="cat">' + t('category') + ': ' + esc(catName(cat)) + '</div><div class="obj">' + t(under ? 'objUnder' : 'objCrew') + '</div>' + extra + explainWord(wid, r.wl) + '</div>';
    }
    var h = normHint(r.hint), ht = hintHTML(h, cat, r.wl);
    return '<div class="face imp">' + mascot('#fff', 'sneak') + '<div class="lbl k">' + t('youImp') + '</div><div class="lbl" style="opacity:.8;margin-top:2px">' + t('hintLbl') + '</div><div class="big xs">' + ht + '</div>' + (h.showCat ? '<div class="cat">' + t('category') + ': ' + esc(catName(cat)) + '</div>' : '') + '<div class="obj">' + t('objImp') + '</div>' + extra + explainHint(h, r.wl) + '</div>';
  }
  VIEW.reveal = function () {
    rev = { shown: false, drag: null };
    var nm = G.players[G.ri];
    return '<div class="scr dk rv"><div class="top"><button class="ib" data-a="leaveq" aria-label="' + t('back') + '">' + ico('back') + '</button><div class="dots" aria-hidden="true">' + G.players.map(function (_, k) { return '<i class="' + (k < G.ri ? 'on' : k === G.ri ? 'cur' : '') + '"></i>'; }).join('') + '</div><div class="cnt">' + (G.roundNo > 1 ? '<span class="rn">' + t('roundN', { n: G.roundNo }) + '</span>' : '') + (G.ri + 1) + ' / ' + G.players.length + '</div></div>' +
      '<div class="who">' + avatar(G.ri, nm) + '<div><small>' + t('passTo') + '</small><b>' + esc(nm) + '</b></div></div><div class="stage" id="stage"><div id="face" aria-live="polite"></div><div class="cover" id="cover" aria-hidden="true" style="--pc:' + pcol(G.ri) + '"><div class="who2">' + charSvg(pseed(G.ri)) + '</div><div class="q">?</div><div class="sw2">' + ico('up') + '<span>' + t('swipe') + '</span></div></div></div>' +
      '<div class="foot" style="width:100%"><button class="btn" id="tapbtn" data-a="tap">' + t('tapReveal') + '</button></div></div>';
  };
  POST.reveal = function () {
    var c = document.getElementById('cover'), st = document.getElementById('stage');
    c.addEventListener('pointerdown', function (e) { if (rev.shown) return; c.setPointerCapture(e.pointerId); fillFace(); rev.drag = { y: e.clientY, t: performance.now(), dy: 0 }; c.style.transition = 'none'; });
    c.addEventListener('pointermove', function (e) { var d = rev.drag; if (!d) return; d.dy = Math.min(0, e.clientY - d.y); c.style.transform = 'translate3d(0,' + d.dy + 'px,0)'; });
    function end() {
      var d = rev.drag; if (!d) return; rev.drag = null; var h = st.clientHeight, v = -d.dy / Math.max(1, performance.now() - d.t);
      if (-d.dy > h * .3 || (v > .6 && -d.dy > 40)) openCard(); else { c.style.transition = reduced() ? 'none' : 'transform .35s cubic-bezier(.2,1.3,.4,1)'; c.style.transform = ''; setTimeout(function () { if (!rev.shown) clearFace(); }, 380); }
    }
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  };
  function fillFace() { var f = document.getElementById('face'); if (f && !f.firstChild) f.innerHTML = faceHtml(); }
  function clearFace() { var f = document.getElementById('face'); if (f) f.innerHTML = ''; }
  function openCard() {
    var c = document.getElementById('cover'), b = document.getElementById('tapbtn'); if (!c) return; fillFace(); rev.shown = true;
    c.style.transition = reduced() ? 'none' : 'transform .5s cubic-bezier(.2,1.2,.3,1)'; c.style.transform = 'translate3d(0,-108%,0)'; sfx('reveal'); vib(12); // identical for every role, so nobody can hear who the impostor is
    b.textContent = t('hideNext'); b.className = 'btn g'; b.dataset.a = 'hide';
  }
  function conceal() { // privacy: runs on background/lock/app-switch/rotation/focus loss
    if (phase !== 'reveal') return;
    var c = document.getElementById('cover'), b = document.getElementById('tapbtn'); if (!c) return;
    clearFace(); rev.shown = false; rev.drag = null; c.style.transition = 'none'; c.style.transform = ''; if (b) { b.textContent = t('tapReveal'); b.className = 'btn'; b.dataset.a = 'tap'; }
  }
  function hideAndPass() {
    conceal(); sfx('pass');
    if (G.ri + 1 < G.players.length) { G.ri++; persist(); render(); } else go('ready');
  }
  ['visibilitychange', 'pagehide', 'blur', 'orientationchange', 'freeze'].forEach(function (ev) { (ev === 'visibilitychange' ? document : window).addEventListener(ev, function () { if (ev !== 'visibilitychange' || document.hidden) conceal(); }); });
  var lastRatio = innerWidth > innerHeight; window.addEventListener('resize', function () { var r = innerWidth > innerHeight; if (r !== lastRatio) { lastRatio = r; conceal(); } });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* READY */
  VIEW.ready = function () {
    return '<div class="scr dk"><div class="center"><div class="rdm">' + mascot('#FFD447', 'wink') + '</div><div class="crowd">' + G.players.map(function (p, i) { return avatar(i, p).replace('style="--pc:', 'style="animation-delay:' + (i * 0.06).toFixed(2) + 's;--pc:'); }).join('') + '</div><h1 class="up">' + t('ready') + '</h1><small>' + t('readySub') + '</small></div><div class="foot"><button class="btn g big" data-a="starttalk">' + ico('play') + t('startTalk') + '</button></div></div>';
  };

  /* ---------- DISCUSSION ---------- */
  var loop = 0;
  function fmtc(ms) { return E.fmt(ms); }
  function pbtnDis(d) { var b = document.getElementById('pbtn'); if (b) b.disabled = d; }
  VIEW.discussion = function () {
    if (!G.clock) { G.clock = new E.Clock(tms('talk')); G.clock.start(); G.talkAlarm = false; persist(); }
    var r = G.round, cat = catOf(r.catId, r.wl);
    return '<div class="scr dk talk"><div class="fill" id="fill"></div><div class="in"><div class="top"><button class="ib" data-a="leaveq" aria-label="' + t('back') + '">' + ico('back') + '</button><div class="dm" id="dm" aria-hidden="true">' + mascot('#FFD447', 'think') + '</div><div style="flex:1;text-align:right">' + (G.roundNo > 1 ? '<span class="tag2 rn">' + t('roundN', { n: G.roundNo }) + '</span> ' : '') + '<span class="tag2">' + esc(catName(cat)) + '</span></div></div>' +
      '<div class="mid"><div class="clock" id="clk" role="timer" aria-live="off" data-a="tpause" title="' + t('tapClock') + '">' + fmtc(G.clock.remaining()) + '</div><div id="state" class="tag2"></div><div class="starter">' + avatar(r.starter, G.players[r.starter], 'lg') + '<div><small>' + t('starter') + '</small><b>' + esc(G.players[r.starter]) + '</b></div></div>' +
      '<div class="avs">' + G.players.map(function (p, i) { return avatar(i, p, i === r.starter ? 'st' : ''); }).join('') + '</div>' +
      (r.modifier ? '<div class="rule" id="rule">' + ico('bolt') + '<span>' + t('mod_' + r.modifier) + '</span></div>' : '') + (r.mode === 'wrongq' ? '<div class="rule">' + ico('chat') + '<span>' + t('talkQ') + '</span></div>' : '<button class="qbtn" data-a="askq">' + ico('chat') + '<span id="qtxt">' + t('askQ') + '</span></button>') + '</div>' +
      '<div class="ctr"><button class="btn" id="pbtn" data-a="tpause">' + ico('pause') + '<span>' + t('pause') + '</span></button><button class="btn" data-a="add" data-ms="30000" id="a30">' + t('add30') + '</button><button class="btn" data-a="add" data-ms="60000" id="a60">' + t('add1m') + '</button></div>' +
      '<button class="btn y big" data-a="tovote" id="vbtn">' + t('toVote') + '</button></div></div>';
  };
  POST.discussion = function () {
    var my = ++loop, fill = document.getElementById('fill'), clk = document.getElementById('clk'), stt = document.getElementById('state'), dm = document.getElementById('dm'), lastTxt = '', lastRun = null, mood = 'think';
    function frame() {
      if (my !== loop || phase !== 'discussion') return; var c = G.clock, r = c.remaining();
      fill.style.transform = 'scaleY(' + c.fill().toFixed(4) + ')';
      var txt = fmtc(r); if (txt !== lastTxt) { lastTxt = txt; clk.textContent = reduced() && false ? txt : txt; if (r > 0 && r <= 10000 && c.running()) { sfx('tick'); if (txt === '0:10' || txt === '0:05') vib(40); } }
      clk.classList.toggle('warn', r > 0 && r <= 10000 && c.running());
      if (G.round.modifier === 'speed' && !G.trapDone && c.running() && c.fill() >= .5) { G.trapDone = true; if (c.cutTo(20000)) { toast(t('speedHit')); vib(60); sfx('alarm'); } persist(); }
      var md = c.done() ? 'shock' : !c.running() ? 'sleep' : 'think'; if (md !== mood) { mood = md; dm.innerHTML = mascot('#FFD447', md); }
      var run = c.running(); if (run !== lastRun) { lastRun = run; var pb = document.getElementById('pbtn'); pb.innerHTML = ico(run ? 'pause' : 'play') + '<span>' + t(run ? 'pause' : 'resume') + '</span>'; }
      var done = c.done(); stt.textContent = done ? t('timeUp') : (!run ? t('paused') : ''); stt.style.visibility = (done || !run) ? 'visible' : 'hidden';
      if (done && !G.talkAlarm) { G.talkAlarm = true; sfx('alarm'); vib([200, 100, 200, 100, 400]); persist(); }
      if (!done) G.talkAlarm = false;
      var room = c.room(); document.getElementById('a30').disabled = room <= 0; pbtnDis(done); document.getElementById('a60').disabled = room <= 0;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /* ---------- VOTING ---------- */
  var vstep = 'pass', vsel = null, vpause = false;
  function nextVoter() { for (var i = 0; i < G.players.length; i++) if (G.ballots[i] === null && (G.out || []).indexOf(i) < 0) return i; return -1; }
  function voted() { return G.ballots.filter(function (b) { return b !== null; }).length; }
  function vtop() {
    var c = G.vclock;
    return '<div class="vbar"><button class="ib" data-a="leaveq" aria-label="' + t('back') + '">' + ico('back') + '</button><div class="vclock" id="vclk">' + fmtc(c.remaining()) + '</div><div class="vtrack"><i id="vfill" style="transform:scaleX(' + (1 - c.fill()).toFixed(3) + ')"></i></div><button class="btn sm" id="vp" data-a="vpause" aria-label="' + t('pause') + '">' + ico(c.running() ? 'pause' : 'play') + '</button><button class="btn sm" data-a="vadd" id="vadd">' + t('add1m') + '</button></div>';
  }
  VIEW.voting = function () {
    if (!G.vclock) { G.vclock = new E.Clock(tms('vote')); G.vclock.start(); vstep = 'pass'; vsel = null; persist(); }
    var i = nextVoter(), body;
    if (i < 0) { return '<div class="scr"></div>'; }
    var nm = G.players[i];
    if (vstep === 'pass') body = '<div class="center">' + avatar(i, nm, 'xl') + '<small>' + t('voteSub') + '</small><h1>' + esc(nm) + '</h1><div class="dots big" aria-hidden="true">' + G.ballots.map(function (b, k) { return '<i class="' + (b !== null ? 'on' : k === i ? 'cur' : '') + '"></i>'; }).join('') + '</div><small>' + t('votedN', { a: voted(), b: G.players.length }) + '</small></div><div class="foot"><button class="btn g big" data-a="vimin">' + t('voteIm', { n: esc(nm) }) + '</button><button class="btn" data-a="vend">' + t('endVote') + '</button></div>';
    else body = '<div class="vq">' + t('castFor', { n: esc(nm) }) + '</div><div class="scroll vgrid">' + G.players.map(function (p, k) { return k === i || (G.out || []).indexOf(k) >= 0 ? '' : '<button class="opt vt' + (vsel === k ? ' on' : '') + '" style="--pc:' + pcol(k) + '" data-a="vpick" data-k="' + k + '" role="radio" aria-checked="' + (vsel === k) + '">' + charSvg(pseed(k)) + '<i class="ck">' + ico('check') + '</i><span>' + esc(p) + '</span></button>'; }).join('') + (G.round.specials ? [E.NONE, E.ALL].map(function (k) { return '<button class="opt vs' + (vsel === k ? ' on' : '') + '" data-a="vpick" data-k="' + k + '">' + ico(k === E.NONE ? 'check' : 'users') + '<span>' + t(k === E.NONE ? 'voteNone' : 'voteAll') + '</span></button>'; }).join('') : '') + '</div><div class="foot"><button class="btn r" data-a="vlock"' + (vsel === null ? ' disabled' : '') + '>' + ico('check') + (vsel === null ? t('lock') : vsel < 0 ? t('lock') : t('lockFor', { n: esc(G.players[vsel]) })) + '</button><button class="btn" data-a="vskip">' + t('abstain') + '</button></div>';
    return '<div class="scr dk">' + vtop() + body + '<div class="shade" id="vshade" style="display:none"><h3>' + t('paused') + '</h3><button class="btn y" data-a="vpause">' + ico('play') + t('resume') + '</button></div></div>';
  };
  POST.voting = function () {
    var my = ++loop;
    function frame() {
      if (my !== loop || phase !== 'voting') return; var c = G.vclock, clk = document.getElementById('vclk'); if (!clk) return;
      clk.textContent = fmtc(c.remaining()); document.getElementById('vfill').style.transform = 'scaleX(' + (1 - c.fill()).toFixed(4) + ')';
      var sh = document.getElementById('vshade'); if (sh) sh.style.display = c.running() ? 'none' : 'flex'; document.getElementById('vadd').disabled = c.room() <= 0;
      if (c.done()) { endVoting(); return; } requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  function endVoting() { finishTally(); sfx('alarm'); go('accusation'); }
  function finishTally() { G.tally = E.tally(G.ballots.map(function (b) { return b === null ? -1 : b; }), G.round.impostors); }
  function afterVote() { vstep = 'pass'; vsel = null; persist(); if (nextVoter() < 0) endVoting(); else render(true); }

  /* ---------- ACCUSATION ---------- */
  VIEW.accusation = function () {
    var T = G.tally, top_ = T.topIdx, inner;
    var tag = '<div class="stk">' + t('accuse') + '</div>';
    if (top_ !== null && top_ < 0) { var right = G.round.twist === (top_ === E.NONE ? 'nobody' : 'everyone');
      inner = tag + '<div class="stg spot" data-s="0">' + mascot('#FFD447', right ? 'shock' : 'laugh') + '</div><div class="stg acard" data-s="0"><h1>' + t(top_ === E.NONE ? 'voteNone' : 'voteAll') + '</h1></div><div class="stg" data-s="1"><div class="stamp ' + (right ? 'bad' : 'good') + '">' + t(right ? 'rightCall' : 'wrongCall') + '</div></div>'; }
    else if (top_ === null) inner = tag + '<div class="spot">' + mascot('#FFD447', 'sneak') + '</div><div class="acard"><h1>' + (T.kind === 'novotes' ? t('noVotes') : t('tieMsg')) + '</h1></div>' +
      '<div class="stg" data-s="1"><div class="stamp bad">' + t('slips') + '</div></div>';
    else inner = tag + '<div class="stg spot" data-s="0">' + avatar(top_, G.players[top_], 'xl') + '</div><div class="stg acard" data-s="0"><h1>' + esc(G.players[top_]) + '</h1></div>' +
      '<div class="stg" data-s="1"><div class="stamp ' + (T.caught ? 'bad' : 'good') + '">' + (T.caught ? t('wasImp') : t('notImp')) + '</div></div>';
    return '<div class="scr dk acc" data-a="skipstg"><div class="center">' + inner + '</div><div class="foot"><button class="btn big g stg" data-s="2" data-a="accnext">' + t('cont2') + '</button></div></div>';
  };
  POST.accusation = function () {
    var els = root.querySelectorAll('.stg');
    function show(d) { els.forEach(function (e) { if (+e.dataset.s <= d) e.classList.add('show'); }); }
    var T = G.tally; if (T.topIdx === null || T.topIdx < 0) { later(function () { show(1); sfx('lose'); }, 900); later(function () { show(2); }, 1800); }
    else { later(function () { show(0); sfx('pass'); }, 500); [700, 850, 1000, 1150, 1300, 1450, 1600, 1750].forEach(function (ms) { later(function () { sfx('tick'); }, ms); }); later(function () { show(1); sfx(T.caught ? 'win' : 'lose'); vib(T.caught ? 30 : [60, 40, 60]); }, 1900); later(function () { show(2); }, 2800); }
    root.querySelector('.scr').onclick = function (e) { if (!e.target.closest('button')) show(9); };
  };

  /* ---------- FINAL GUESS ---------- */
  var gt = null;
  VIEW.finalguess = function () {
    var r = G.round, nm = G.players[G.tally.topIdx];
    G.guessSel = G.guessSel === undefined ? null : G.guessSel; gt = { start: Date.now(), done: false };
    return '<div class="scr dk"><div class="vbar"><div class="vclock" id="gclk">' + Math.ceil(tms('guess') / 1000) + '</div><div class="vtrack"><i id="gfill" style="background:var(--red)"></i></div></div><div class="center" style="flex:none;padding:6px 0 12px"><div class="fgm">' + mascot('#FFD447', 'nervous') + '</div><h1 class="up" style="color:var(--red)">' + t('lastChance') + '</h1><small>' + t('guessSub', { n: esc(nm) }) + '</small></div>' +
      '<div class="scroll" id="gl">' + r.choices.map(function (c, k) { return '<button class="opt" data-a="gpick" data-k="' + k + '" role="radio" aria-checked="false"><span style="flex:1">' + esc(c) + '</span></button>'; }).join('') + '</div><div class="foot"><button class="btn r" data-a="glock" disabled>' + t('guessLock') + '</button></div></div>';
  };
  POST.finalguess = function () {
    var my = ++loop; G.guessSel = null;
    function frame() {
      if (my !== loop || phase !== 'finalguess' || gt.done) return; var left = tms('guess') - (Date.now() - gt.start), c = document.getElementById('gclk'); if (!c) return;
      c.textContent = Math.max(0, Math.ceil(left / 1000)); document.getElementById('gfill').style.transform = 'scaleX(' + Math.max(0, left / tms('guess')).toFixed(4) + ')';
      if (left <= 0) { finishGuess(null); return; } requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  function finishGuess(sel) { // sel = locked choice index or null (timed out / not locked = wrong)
    if (gt.done) return; gt.done = true; var r = G.round, ok = sel !== null && r.choices[sel] === r.word;
    G.guess = { choice: sel === null ? null : r.choices[sel], correct: ok, timedOut: sel === null }; go('results');
  }

  /* ---------- RESULTS ---------- */
  function computeOutcome() {
    if (G.outcome) return;
    G.outcome = G.elimResult ? { winner: G.elimResult.winner, reason: G.elimResult.reason } : E.resolve(G.tally, finalOn(), G.guess ? G.guess.correct : null, G.round); G.outcome.accused = G.tally.topIdx;
    if (!G.boardApplied) { // party scoreboard (separate from long-term stats)
      var pts = E.scoreRound(G.players.length, G.round.impostors, G.ballots.map(function (b) { return b === null ? -1 : b; }), G.outcome, G.round);
      G.players.forEach(function (p, i) { var k = E.nameKey(p), e = P.board[k] || (P.board[k] = { name: p, pts: 0 }); e.pts += pts[i]; e.name = p; });
      G.roundPts = pts; G.boardApplied = true; savePrefs();
    }
    if (!G.statsApplied && P.track) {
      E.applyResult(P.stats, { players: G.players, impostors: G.round.impostors, ballots: G.ballots.map(function (b) { return b === null ? -1 : b; }), tally: G.tally, outcome: G.outcome, guessCorrect: G.guess ? G.guess.correct : null }); savePrefs();
    }
    G.statsApplied = true;
  }
  VIEW.results = function () {
    if (!G.tally) finishTally(); computeOutcome(); persist();
    var r = G.round, o = G.outcome, cat = r.mode === 'wrongq' ? { id: 'questions', name: t('mode_wrongq'), bg: t('mode_wrongq'), words: [] } : catOf(r.catId, r.wl), civ = o.winner === 'civilians', none = o.winner === 'none';
    var why = { caught: 'rCaught', 'caught-wrong-guess': 'rCaughtWrong', 'final-guess': 'rFinal', 'wrong-accusation': 'rWrong', tie: 'rTie', 'no-votes': 'rNone', 'nobody-spotted': 'rNobodyOk', 'nobody-fooled': 'rNobodyBad', 'everyone-spotted': 'rAllOk', 'everyone-fooled': 'rAllBad', 'wrong-special': 'rSpecialBad', 'all-caught': 'rAllCaught', outnumbered: 'rOutnumbered' }[o.reason];
    var goalHit = P.roundsGoal && G.roundNo >= P.roundsGoal;
    var imps = r.impostors.map(function (i) { return esc(G.players[i]); }).join(', ');
    var hintTxt = hintHTML(normHint(r.hint), cat, r.wl);
    var max = Math.max(1, Math.max.apply(null, G.tally.counts));
    var bars = G.players.map(function (p, i) { return { p: p, i: i, c: G.tally.counts[i] }; }).sort(function (a, b) { return b.c - a.c; }).map(function (x) { return '<div class="vb' + (r.impostors.indexOf(x.i) >= 0 ? ' imp' : '') + '"><span class="nm">' + esc(x.p) + '</span><span class="tr"><i style="width:' + (x.c / max * 100) + '%"></i></span><span class="c">' + x.c + '</span></div>'; }).join('');
    return '<div class="scr" id="res"><div class="scroll" style="padding-bottom:8px"><div class="stg reshead" data-s="0"><div class="avs">' + r.impostors.map(function (i) { return avatar(i, G.players[i]); }).join('') + '</div><small>' + (G.roundNo > 1 ? '<span class="rn">' + t('roundN', { n: G.roundNo }) + '</span> ' : '') + (!r.impostors.length ? t('nobodyWas') : r.impostors.length === G.players.length && G.players.length > 1 ? t('allWere') : r.impostors.length > 1 ? t('impWere') : t('impWas')) + '</small><div class="big2">' + imps + '</div></div>' +
      '<div class="stg win ' + (civ ? 'c' : none ? 'n' : 'i') + '" data-s="1">' + confetti(civ) + mascot('#FFD447', none ? 'laugh' : civ && r.impostors.length ? 'busted' : civ ? 'party' : 'party', t('busted')) + '<div class="big2" style="font-size:clamp(1.6rem,9vw,2.6rem)">' + t(none ? 'noneWin' : civ ? 'crewWin' : 'impWin') + '</div><p>' + t(why) + '</p></div>' +
      twistRow(r) +
      '<div class="stg card" data-s="2" style="margin-top:12px">' + (r.mode === 'wrongq' ? '<div class="kv col"><span>' + t('qMain') + '</span><b>' + esc(r.word) + '</b></div><div class="kv col"><span>' + t('qOdd') + '</span><b style="color:var(--red)">' + esc(r.decoy) + '</b></div>' :
      '<div class="kv"><span>' + t('wordWas') + '</span><b>' + esc(r.word) + '</b></div>' + meaningRow(r) + '<div class="kv"><span>' + t('category') + '</span><b>' + esc(catName(cat)) + '</b></div>') +
      (r.agent !== null && r.agent !== undefined ? '<div class="kv"><span>' + t('agentWas') + '</span><b>' + esc(G.players[r.agent]) + '</b></div>' : '') +
      (r.mode === 'wrongq' || !r.impostors.length ? '' : r.mode === 'undercover' ? '<div class="kv"><span>' + t('decoyWas') + '</span><b style="color:var(--red)">' + esc(r.decoy) + '</b></div>' : '<div class="kv"><span>' + t('hintWas') + '</span><b>' + hintTxt + '</b></div>') +
      sharpRow() + (G.guess ? '<div class="kv"><span>' + t('guessed') + '</span><b style="color:var(--' + (G.guess.correct ? 'grn' : 'red') + ')">' + (G.guess.timedOut ? t('timedOut') : esc(G.guess.choice)) + '</b></div>' : '') + '</div>' +
      '<div class="stg card" data-s="3" style="margin-top:12px"><h4 style="margin-bottom:6px">' + t('votes') + '</h4>' + bars + '<div class="kv"><span>' + t('abst') + '</span><b>' + G.tally.abstain + '</b></div></div>' + boardHtml() + '</div>' +
      (goalHit ? partyOver() : '') + '<div class="foot stg" data-s="4"><button class="btn g" data-a="' + (goalHit ? 'newparty' : 'again') + '">' + t(goalHit ? 'newParty' : 'again') + '</button><div class="grid2"><button class="btn sm" style="width:100%" data-a="editparty">' + t('edit') + '</button><button class="btn sm" style="width:100%" data-a="chcats">' + t('changeCats') + '</button></div><div class="grid2"><button class="btn sm" style="width:100%" data-a="share">' + ico('share') + t('share') + '</button><button class="btn sm" style="width:100%" data-a="tomenu">' + t('menu') + '</button></div></div></div>';
  };
  function confetti(civ) { var cols = civ ? ['#29C780', '#FFD447', '#5689FF', '#fff'] : ['#F23948', '#FFD447', '#fff', '#14151D'], h = '<div class="confetti" aria-hidden="true">'; for (var k = 0; k < 26; k++) h += '<i style="left:' + ((k * 37) % 100) + '%;background:' + cols[k % cols.length] + ';animation-delay:' + (k % 7) * .09 + 's;--dx:' + (((k * 53) % 120) - 60) + 'px;--r:' + ((k * 97) % 720) + 'deg"></i>'; return h + '</div>'; }
  function twistRow(r) { // the secret twist / chaos rule is revealed at the end
    var bits = [];
    if (r.session === 'chaos') bits.push('<div class="kv"><span>' + t('chaosMode') + '</span><b>' + t('mode_' + r.mode) + '</b></div>');
    if (r.twist) bits.push('<div class="kv col"><span>' + ico('gift') + ' ' + t('twistWas') + '</span><b>' + t('tw_' + r.twist) + '</b><small>' + t('twd_' + r.twist) + '</small></div>');
    else if (r.session === 'mystery') bits.push('<div class="kv"><span>' + ico('gift') + ' ' + t('twistWas') + '</span><b>' + t('noTwist') + '</b></div>');
    if (r.modifier && r.modifier !== r.twist) bits.push('<div class="kv"><span>' + ico('bolt') + ' ' + t('ruleWas') + '</span><b>' + t('mod_' + r.modifier) + '</b></div>');
    return bits.length ? '<div class="stg card twist" data-s="1" style="margin-top:12px">' + bits.join('') + '</div>' : '';
  }
  function partyOver() { // end of a 3/5/10-round party: final standings + fun titles
    var rows = Object.keys(P.board).map(function (k) { return P.board[k]; }).filter(function (x) { return G.players.some(function (p) { return E.nameKey(p) === E.nameKey(x.name); }); }).sort(function (a, b) { return b.pts - a.pts; });
    var aw = E.awards(P.stats).slice(0, 4).map(function (a) { return '<div class="kv"><span>' + t({ deception: 'aDeception', detective: 'aDetective', suspicious: 'aSuspicious', survivor: 'aSurvivor' }[a.id] || a.id) + '</span><b>' + esc(a.name) + '</b></div>'; }).join('');
    return '<div class="stg card over" data-s="3" style="margin-top:12px"><h4>' + t('partyOver', { n: G.roundNo }) + '</h4>' + (rows[0] ? '<div class="kv lead"><span>' + ico('crown') + ' ' + t('champion') + '</span><b>' + esc(rows[0].name) + ' · ' + rows[0].pts + '</b></div>' : '') + aw + '</div>';
  }
  function sharpRow() { // who voted for an impostor
    var who = G.players.filter(function (p, i) { var b = G.ballots[i]; return b !== null && b >= 0 && G.round.impostors.indexOf(b) >= 0; });
    return '<div class="kv"><span>' + ico('crown') + ' ' + t(who.length ? 'sharp' : 'noSharp') + '</span><b>' + (who.length ? esc(who.join(', ')) : '—') + '</b></div>';
  }
  function meaningRow(r) {
    var b = bgInfo(r.wordId); if (!b) return '';
    if (r.wl === 'bg') return ENW[r.wordId] ? '<div class="kv"><span>' + t('inEnglish') + '</span><b>' + esc(ENW[r.wordId]) + '</b></div>' : '';
    return '<div class="kv"><span>' + t('meaning') + '</span><b>' + esc(b[0]) + '</b></div>';
  }
  function boardHtml() { // only the current party's players, best first
    var rows = G.players.map(function (p, i) { var e = P.board[E.nameKey(p)]; return { p: p, i: i, pts: e ? e.pts : 0, d: G.roundPts ? G.roundPts[i] : 0 }; }).sort(function (a, b) { return b.pts - a.pts || a.i - b.i; });
    return '<div class="stg card" data-s="3" style="margin-top:12px" id="board"><div class="bhead"><h4>' + t('board') + '</h4><button class="btn sm" data-a="resetboardq">' + t('resetBoard') + '</button></div>' +
      rows.map(function (x, k) { return '<div class="kv' + (k === 0 && x.pts > 0 ? ' lead' : '') + '"><span>' + (k === 0 && x.pts > 0 ? ico('crown') : (k + 1) + '.') + ' ' + esc(x.p) + '</span><b>' + x.pts + (x.d ? ' <em class="plus">+' + x.d + '</em>' : '') + '</b></div>'; }).join('') + '<div class="sub" style="margin-top:8px">' + t('ptsRules') + '</div></div>';
  }
  POST.results = function () {
    var els = root.querySelectorAll('.stg'), civ = G.outcome.winner === 'civilians';
    function show(d) { els.forEach(function (e) { if (+e.dataset.s <= d) e.classList.add('show'); }); }
    if (reduced() || G.resShown) { show(9); return; }
    G.resShown = true;
    [0, 1, 2, 3, 4].forEach(function (s) { later(function () { show(s); if (s === 0) sfx('pass'); if (s === 1) { sfx(civ ? 'win' : 'lose'); vib(civ ? 40 : [80, 50, 80]); } }, 700 + s * 1100); });
    document.getElementById('res').onclick = function (e) { if (!e.target.closest('button')) show(9); };
  };

  /* ---------- actions ---------- */
  function leaveModal() { modal = { title: t('leave'), text: t('leaveSub'), ok: t('leaveBtn'), no: t('stay'), kind: 'leave' }; render(true); }
  function toHome() { clearSession(); G = null; go('home', true); }
  var lastBack = 0;
  function back() {
    if (phase === 'home') { if (Date.now() - lastBack < 2200) { try { window.Capacitor.Plugins.App.exitApp(); } catch (e) { } } else { lastBack = Date.now(); toast(t('pressBack')); } return; }
    if (['reveal', 'ready', 'discussion', 'voting', 'accusation', 'finalguess'].indexOf(phase) >= 0) return leaveModal();
    if (phase === 'results') return toHome();
    if (phase === 'pack') { go('categories', true); return; }
    if (phase === 'categories') { go(catFrom === 'lobby' ? 'lobby' : 'home', true); return; }
    if (phase === 'settings') { go(from === 'lobby' ? 'lobby' : 'home', true); return; }
    if (phase === 'modes') { go(modeFrom === 'lobby' || modeFrom === 'settings' ? modeFrom : 'home', true); return; }
    go(phase === 'lobby' ? 'home' : 'home', true);
  }
  var ACT = {
    play: function () { go('lobby'); }, cont: function () {
      var s = load(SS, null); if (!s) { sess = null; return render(); }
      G = s.G; if (G.clock) G.clock = E.Clock.restore(G.clock); if (G.vclock) G.vclock = E.Clock.restore(G.vclock);
      if (s.phase === 'results' && !G.outcome) G.outcome = null; vstep = 'pass'; vsel = null; go(s.phase, true);
    },
    'to-howto': function () { go('howto'); }, 'to-categories': function () { go('categories'); }, 'to-settings': function () { go('settings'); }, 'to-stats': function () { go('stats'); }, back: back,
    home: function () { go('home', true); },
    dec: function () { setN(P.names.length - 1); }, inc: function () { setN(P.names.length + 1); }, setn: function (el) { setN(+el.dataset.n); },
    rm: function (el) { var i = +el.dataset.i; if (P.names.length <= 3) return; P.names.splice(i, 1); P.av.splice(i, 1); touched = {}; savePrefs(); render(true); },
    avc: function (el) { var i = +el.dataset.i; P.av[i] = ((P.av[i] || 0) + 1) % 997; savePrefs(); live(); sfx('tap'); },
    startgame: startGame,
    tc: function (el) { var id = el.dataset.id, k = P.selected.indexOf(id); if (k >= 0) P.selected.splice(k, 1); else P.selected.push(id); catRefresh(); },
    fv: function (el) { var id = el.dataset.id, k = P.fav.indexOf(id); if (k >= 0) P.fav.splice(k, 1); else P.fav.push(id); catRefresh(); },
    call: function () { P.selected = allCats('en').map(function (c) { return c.id; }); catRefresh(); }, cnone: function () { P.selected = []; catRefresh(); },
    cmix: function () { P.selected = E.shuffle(allCats('en').map(function (c) { return c.id; })).slice(0, 6); catRefresh(); },
    newpack: function () { PK = { id: null, name: '', text: '', color: PALP[P.custom.length % PALP.length] }; go('pack'); },
    editpack: function (el) { var p = P.custom.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return; PK = { id: p.id, name: p.name, text: p.text || p.words.map(function (w) { return w[1] + (w[2] ? ' - ' + w[2] : ''); }).join('\n'), color: p.color }; go('pack'); },
    savepack: function () { savePack(); },
    delpackq: function () { modal = { title: t('delQ'), text: esc(PK.name), ok: t('del'), no: t('cancel'), kind: 'delpack' }; render(true); },
    wlang: function (el) { P.wlang = el.dataset.v; savePrefs(); render(true); },
    resetboardq: function () { modal = { title: t('resetBoardQ'), text: t('resetSub'), ok: t('confirm'), no: t('cancel'), kind: 'board' }; render(true); },
    cfav: function () { favOnly = !favOnly; render(true); },
    set: function (el) { var k = el.dataset.k, v = el.dataset.v; P[k] = isNaN(+v) ? v : +v; if (k === 'theme' || k === 'size') applyLook(); savePrefs(); render(true); },
    tg: function (el) { var k = el.dataset.k; P[k] = !P[k]; if (k === 'awake') wake(false); savePrefs(); render(true); },
    lang: function (el) { P.lang = el.dataset.v; savePrefs(); render(true); }, theme: function (el) { P.theme = el.dataset.v; applyLook(); savePrefs(); render(true); },
    resetq: function () { modal = { title: t('resetQ'), text: t('resetSub'), ok: t('confirm'), no: t('cancel'), kind: 'reset' }; render(true); },
    leaveq: leaveModal, mno: function () { modal = null; render(true); },
    mok: function () {
      var k = modal.kind, mi = modal.i; modal = null;
      if (k === 'leave') toHome();
      else if (k === 'reset') { P.stats = E.emptyStats(); savePrefs(); render(true); }
      else if (k === 'group') { (P.groups || []).splice(mi, 1); savePrefs(); render(true); }
      else if (k === 'clear') { P.names = P.names.map(function () { return ''; }); touched = {}; tried = false; savePrefs(); render(true); }
      else if (k === 'words') { P.used = {}; savePrefs(); render(true); toast(t('wordsReset')); }
      else if (k === 'board') { P.board = {}; if (G) G.roundPts = null; savePrefs(); persist(); render(true); }
      else if (k === 'delpack') { var id = PK.id; P.custom = P.custom.filter(function (p) { return p.id !== id; }); P.selected = P.selected.filter(function (x) { return x !== id; }); savePrefs(); go('categories', true); }
    },
    tap: function () { openCard(); }, hide: hideAndPass,
    explain: function (el) { var b = el.nextElementSibling; b.hidden = !b.hidden; el.setAttribute('aria-expanded', !b.hidden); },
    starttalk: function () { go('discussion'); },
    tpause: function () { var c = G.clock; if (c.running()) c.pause(); else c.resume(); sfx('tap'); persist(); },
    add: function (el) { if (G.clock.extend(+el.dataset.ms)) { sfx('tap'); persist(); } },
    tovote: function () { G.vclock = null; G.ballots = G.players.map(function () { return null; }); go('voting'); },
    vpause: function () { var c = G.vclock; if (c.running()) c.pause(); else c.resume(); persist(); var b = document.getElementById('vp'); if (b) b.innerHTML = ico(c.running() ? 'pause' : 'play'); },
    vadd: function () { if (G.vclock.extend(60000)) { sfx('tap'); persist(); } },
    vimin: function () { vstep = 'cast'; vsel = null; sfx('pass'); render(true); },
    vpick: function (el) { vsel = +el.dataset.k; sfx('tap'); render(true); },
    vlock: function () { var i = nextVoter(); if (vsel === null || E.validateVote(i, vsel, G.players.length, G.ballots, { specials: G.round.specials, out: G.out })) return; G.ballots[i] = vsel; sfx('reveal'); vib(10); afterVote(); },
    vskip: function () { var i = nextVoter(); if (E.validateVote(i, null, G.players.length, G.ballots)) return; G.ballots[i] = -1; afterVote(); },
    vend: function () { endVoting(); },
    accnext: function () {
      var r = G.round, T = G.tally;
      if (r.elim && T.caught) { // Double Trouble elimination: keep voting until all impostors are out
        G.out = (G.out || []).concat([T.topIdx]); var ne = E.nextElimination(r, G.out);
        if (!ne.done) { G.vclock = null; G.tally = null; G.ballots = G.players.map(function (_, i) { return G.out.indexOf(i) >= 0 ? -1 : null; }); toast(t('elimNext', { n: ne.left })); go('voting'); return; }
        G.elimResult = { winner: ne.winner, reason: ne.reason }; G.guess = null; go('results'); return;
      }
      if (finalOn() && T.caught) go('finalguess'); else { G.guess = null; go('results'); }
    },
    gpick: function (el) { G.guessSel = +el.dataset.k; root.querySelectorAll('.opt').forEach(function (b) { var on = +b.dataset.k === G.guessSel; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); root.querySelector('[data-a=glock]').disabled = false; sfx('tap'); },
    glock: function () { if (G.guessSel !== null) finishGuess(G.guessSel); },
    again: function () { var pv = { impostors: G.round.impostors, roundNo: G.roundNo }, keep = G.players.join('|') === P.names.map(function (s) { return s.trim().replace(/\s+/g, ' '); }).join('|'); newRound(keep ? pv : null); go('reveal'); },
    editparty: function () { clearSession(); G = null; go('lobby', true); },
    chcats: function () { clearSession(); G = null; go('categories', true); catFrom = 'lobby'; },
    tomenu: toHome,
    savegroup: function () { var nm = P.names.map(function (x) { return x.trim(); }).filter(Boolean); if (nm.length < 3) { toast(t('noName')); return; } P.groups = (P.groups || []).filter(function (g) { return g.names.join('|') !== nm.join('|'); }); if (P.groups.length >= 8) P.groups.shift(); P.groups.push({ name: nm.slice(0, 2).join(', ') + (nm.length > 2 ? ' +' + (nm.length - 2) : ''), names: nm }); savePrefs(); render(true); toast(t('saved')); },
    loadgroup: function (el) { var g = (P.groups || [])[+el.dataset.i]; if (!g) return; P.names = g.names.slice(); P.av = P.names.map(function (_, i) { return P.av[i] || 0; }); touched = {}; tried = false; savePrefs(); render(true); },
    delgroupq: function (el) { var i = +el.dataset.i, g = (P.groups || [])[i]; if (!g) return; modal = { title: t('delGroupQ'), text: g.names.join(', '), ok: t('del'), no: t('cancel'), kind: 'group', i: i }; render(true); },
    exportpack: function () { var p = P.custom.filter(function (x) { return x.id === PK.id; })[0]; if (!p) return; var txt = p.name + '\n' + p.words.map(function (w) { return w[2] ? w[1] + ' - ' + w[2] : w[1]; }).join('\n');
      try { if (navigator.share) { navigator.share({ title: p.name, text: txt }).catch(function () { }); return; } } catch (e) { }
      try { navigator.clipboard.writeText(txt).then(function () { toast(t('copied')); }, function () { toast(t('copyFail')); }); } catch (e) { toast(t('copyFail')); } },
    'to-modes': function () { modeFrom = phase; go('modes'); },
    pickmode: function (el) { var m = el.dataset.m; if (!E.modeAllowed(m, P.names.length)) { toast(t('needN', { n: E.MODES[m] })); return; } P.mode = m; savePrefs(); sfx('pop'); render(true); },
    modesdone: function () { go(modeFrom === 'modes' ? 'home' : modeFrom, true); },
    savesetup: function () { P.setups = P.setups || []; if (P.setups.length >= 6) P.setups.shift(); P.setups.push({ name: t('mode_' + P.mode) + ' · ' + t(P.hint) + (P.roundsGoal ? ' · ' + P.roundsGoal : ''), v: { mode: P.mode, hint: P.hint, imp: P.imp, talkMs: P.talkMs, voteMs: P.voteMs, guessMs: P.guessMs, final: P.final, starter: P.starter, fair: P.fair, impKnow: P.impKnow, elim: P.elim, blindCat: P.blindCat, twistFreq: P.twistFreq, roundsGoal: P.roundsGoal, selected: P.selected.slice() } }); savePrefs(); render(true); toast(t('saved')); },
    loadsetup: function (el) { var x = (P.setups || [])[+el.dataset.i]; if (!x) return; Object.keys(x.v).forEach(function (k) { P[k] = Array.isArray(x.v[k]) ? x.v[k].slice() : x.v[k]; }); P.selected = P.selected.filter(function (id) { return allCats('en').some(function (c) { return c.id === id; }); }); savePrefs(); render(true); toast(x.name); },
    delsetup: function (el) { (P.setups || []).splice(+el.dataset.i, 1); savePrefs(); render(true); },
    newparty: function () { Object.keys(P.board).forEach(function (k) { delete P.board[k]; }); savePrefs(); newRound(null); go('reveal'); },
    quick: function () { if (!P.selected.length) return go('categories'); sfx('whoosh'); newRound(); go('reveal'); },
    poke: function () { var m = ['wink', 'laugh', 'spin', 'shock', 'think', 'wave'][pokes++ % 6]; sfx('pop'); vib(8); homeMascot(m, 1800); homeTalk(pickLine('mLines', homeLine)); },
    reroll: function (el) { var k = +el.dataset.k; homeSeeds[k] = Math.floor(Math.random() * 1e6); el.innerHTML = charSvg(homeSeeds[k]); sfx('pop'); },
    qlang: function () { P.lang = P.lang === 'en' ? 'bg' : 'en'; homeLine = null; savePrefs(); render(true); },
    qsound: function () { P.sound = !P.sound; savePrefs(); render(true); if (P.sound) sfx('pop'); },
    preset: function (el) { var k = el.dataset.p; P.selected = k === 'all' ? allCats('en').map(function (c) { return c.id; }) : PRESETS[k].slice(); catRefresh(); },
    pshuf: function () { var idx = E.shuffle(P.names.map(function (_, i) { return i; })); P.names = idx.map(function (i) { return P.names[i]; }); P.av = idx.map(function (i) { return P.av[i] || 0; }); touched = {}; savePrefs(); render(true); toast(t('shuffled')); },
    pclearq: function () { modal = { title: t('clearQ'), text: t('playersN', { n: P.names.length }), ok: t('confirm'), no: t('cancel'), kind: 'clear' }; render(true); },
    resetwordsq: function () { modal = { title: t('resetWords') + '?', text: t('resetWordsSub'), ok: t('confirm'), no: t('cancel'), kind: 'words' }; render(true); },
    askq: function () { var e = document.getElementById('qtxt'); if (e) { e.textContent = pickLine('qLines', e.textContent); e.parentNode.classList.add('on'); } },
    share: function () {
      var txt = t('shareTxt', { imp: G.round.impostors.map(function (i) { return G.players[i]; }).join(', '), w: G.round.word });
      try { if (navigator.share) { navigator.share({ text: txt }).catch(function () { }); return; } } catch (e) { }
      try { navigator.clipboard.writeText(txt).then(function () { toast(t('copied')); }, function () { toast(txt); }); } catch (e) { toast(txt); }
    }
  };
  root.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]'); if (!el || el.disabled) return; var a = el.dataset.a; if (a === 'skipstg') return;
    if (el.tagName === 'BUTTON' && !['tap', 'hide'].includes(a)) sfx('tap');
    if (ACT[a]) ACT[a](el);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') back(); else if (e.key === ' ' && phase === 'discussion' && !modal) { e.preventDefault(); ACT.tpause(); } });
  try { var cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (cap) cap.addListener('backButton', back); } catch (e) { }

  function applyLook() { var th = P.theme === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : P.theme; document.documentElement.dataset.theme = th; document.documentElement.dataset.size = P.size || 'n'; var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', th === 'light' ? '#F4F3F8' : '#0B0B12'); }
  applyLook(); try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { if (P.theme === 'auto') applyLook(); }); } catch (e) { }
  if (reduced()) root.classList.add('rm');
  window.FakeItApp = { get phase() { return phase; }, get G() { return G; }, get P() { return P; }, go: go, ACT: ACT };
  var vv = window.visualViewport; if (vv) vv.addEventListener('resize', function () { document.documentElement.style.setProperty('--vh', vv.height + 'px'); });
  render();
  try { if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { }
})();
