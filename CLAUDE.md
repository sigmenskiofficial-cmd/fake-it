# CLAUDE.md — Fake It (read this first)

You are continuing work on **Fake It**, an offline pass-and-play impostor word party game for one phone (3–22 players). It was built over a long chat with the owner, who is Bulgarian, writes casually and wants the game "upgraded to the max". This file is the full handoff: treat it as the source of truth for history, rules and conventions.

## The owner's requirements (never break these)
- Pass-and-play on ONE phone. Each player privately swipes (or taps) to reveal a card: civilians see the secret word, the impostor sees only a hint. The card hides again on pass, on app background and on rotation.
- Players: 3 by default, 3–22 allowed, every player named in the lobby before starting (no empty or duplicate names).
- Discussion timer: 2:00 by default, fills the whole screen in **red** as time passes, pause/resume, +30 s / +1 min, total never above 7:00. Voting has its own 2:00 timer, same 7:00 cap.
- Private per-player voting, accusation, Final Chance (caught impostor picks the word from 4 options in 10 s), cinematic results.
- Impostor visuals are **pure red** (#F23948); player colours never use red. Bold party look: red grid menus, dark grid gameplay, thick dark outlines, chunky 3D buttons, Rubik headings. Flat solid-color design, no gradients/glassmorphism, original mascot, no AI-slop icons. Palette: bg #101117, surface #1C1E27, text #FFF, secondary #A7A9B6, red #F23948, green #29C780, yellow #FFD447, blue #5689FF.
- Fully offline: no network calls, no ads, no accounts, no subscriptions, no locked categories.
- Smooth: animate only transform/opacity; follow the device refresh rate.
- UI in English and Bulgarian.
- Honesty rule from the owner's brief: never claim a build works unless you actually built and ran it; never invent download links.

## Project layout
- `src/www/` — the whole game, plain HTML/CSS/JS, no build step.
  - `js/engine.js` — pure logic (UMD, `window.FakeIt` / `require`). Rounds, roles, shuffle-bag word picking, `hintFor` (easy/normal/hard), `buildChoices`, `pickDecoy` (Undercover), `createRound`, `Clock` (wall-clock, monotonic, pause/extend/save/restore), `validateVote`, `tally`, `resolve`, `parsePack` (custom packs), `scoreRound` (party scoreboard), `FLOW`/`canGo` state machine, stats + awards.
  - `js/app.js` — single IIFE UI. `VIEW[phase]` returns HTML, `POST[phase]` wires it up, actions via `data-a="name"` → `ACT.name`. `go(phase)` changes screens. Prefs in localStorage key `fakeit-v2`, live session in `fakeit-session-v2`. Test hook: `window.FakeItApp` (`ACT`, `G`, `P`, `phase`, `go`).
  - `js/data.js` — `window.FAKEIT_DATA.categories[] = {id, name, color, icon(svg paths), words: [[id, word, hint], ...]}`. 73 categories, 3,497 entries (v3.2 swapped obscure words for everyday ones). Ids look like `food.pizza`.
  - `js/bg.js` — `FAKEIT_BG[id] = [bulgarianExplanation, bulgarianHint, bulgarianWord]`, `FAKEIT_BG_CATS[categoryId] = 'Bulgarian name'`. Every entry must have all three.
  - `js/i18n.js` — `window.I18N.en` / `.bg`, same keys in both (test this).
  - `css/app.css`, bundled Nunito font, `manifest.webmanifest`, `sw.js` (network-first, registers only on https top-level outside Capacitor), `icons/`.
- `android/` — Capacitor 7 project (`webDir: src/www`), portrait, FLAG_SECURE `PrivacyPlugin.java`, no INTERNET permission, versionName 3.0. Run `npx cap sync android` after web changes.
- `.github/workflows/android.yml` builds a debug APK; `pages.yml` publishes `src/www` to GitHub Pages.
- `tests/engine.test.js` (64 unit tests), `tests/e2e.py` (75 Playwright checks), `tests/e2e_v3.py` (~42 checks for V3 features), `tests/e2e_v32.py` (47 checks for 3.2).

## How to run and test
```
cd src/www && python3 -m http.server 8765      # keep running
npm test                                        # unit tests
python3 tests/e2e.py && python3 tests/e2e_v3.py && python3 tests/e2e_v32.py # browser tests (need playwright + chromium)
```
All must pass with 0 JS errors before you call anything done. Add tests for every new feature.

## Data rules (the tests enforce these)
- No duplicate words inside a category (English and Bulgarian, case/punctuation-insensitive).
- A hint must never contain its word, and the word must not contain the hint (both languages). Also avoid hints that share an obvious stem with the word.
- Every category has ≥ 40 entries, a Bulgarian name, and every entry has Bulgarian word + hint + explanation.
- When adding words, keep the `[id, word, hint]` format, generate ids as `categoryId.slug`, and add the matching `FAKEIT_BG` entry.

## History (what was built, in order)
1. First mobile version, then app feel, dark theme, real icons, pure-red impostor, bigger word list.
2. V2.0 full rebuild from the owner's long "ULTIMATE MOBILE GAME OVERHAUL" brief: engine/UI split, state machine, persisted Continue Party, stats + awards, settings, EN/BG UI, Capacitor Android project.
3. Expanded to 62 categories / 3,162 words.
4. Bulgarian "Explain" guide for every word and hint (impostor only ever sees the hint translated, never the word).
5. V3.0: Bulgarian word mode (Settings → Word language), 11 new categories (3,716 words), Undercover mode, custom word packs, party scoreboard, installable web app + Pages workflow.

6. V3.1: full visual overhaul inspired by a competitor's bold style (not copied): red grid menus (`.scr`), dark grid gameplay (`.scr.dk`), Rubik display font, `charSvg(seed)` cartoon characters in app.js, category tiles (`.cgrid .cw .row`), voting character tiles (`.vgrid .opt.vt`). Grids use `grid-auto-rows:max-content` (otherwise rows shrink inside the scroll container).
7. Animated mascot: `mascot(body, mode, stamp)` with modes idle (home), sneak (impostor card: slides in, shifty eyes, hand rub, sneaky sound), busted (civilians win: shake, hat flies, moustache falls, BUSTED stamp) and party (impostor wins: jumps, shades, hat flip, sparkles). Animations live in app.css under "mascot animations" and pause until the results stage is shown.
8. Hints rewritten: every hint is a 2–4 word clue in English and Bulgarian (tested: no one-word hints). Rule of thumb: a hint must clearly belong to the word but fit 2–3 other words in the same category, so the impostor can bluff without knowing the answer ("Offside" -> "referee's whistle call", not "Flag"; "Mars" -> "rocky planet next door", not "the red planet"). The impostor card also shows the category (except on Hard).
9. V3.2 ("make the words casual + 100 improvements", full list in IMPROVEMENTS.md): 546 obscure words removed, 327 everyday ones added (EN+BG, slang, Bulgarian life); new players start on the Everyday preset (`PRESETS` in app.js: everyday/party/kids/bg); new home (EN/BG + sound toggles, speech bubble, tappable mascot + characters, Last party + Quick start); mascot moods wave/wink/think/shock/sleep/laugh/nervous/spin used across screens; fair impostor rotation (`createRound({avoid})`), round counter, question helper, tap-clock pause, progress dots, confetti, share, crown, lobby shuffle/clear/impostor chips, settings sections, text size, auto theme, reset word history, landscape cover, toasts. Owner's taste: casual everyday words everyone at a Bulgarian party knows; no nerdy/obscure entries.

## Known limitations (be honest about these)
- APK is built by GitHub Actions (repo sigmenskiofficial-cmd/fake-it, Releases -> "Fake It (latest build)" -> FakeIt.apk, rebuilt on every push). First green build 2026-12-13, ~4.3 MB, debug-signed, contains the current src/www. Not yet confirmed installed/played on a real phone: FLAG_SECURE and back button still untested on a device.
- Bulgarian text is hand-written, not proofread by a native speaker.
- No per-entry difficulty; difficulty only changes the hint.
- Offline worker / Add to Home screen untested on a real phone. TalkBack untested.
- Multi-impostor Final Chance: only one guess.

## Ideas the owner may ask for next
More words (especially Bulgarian-themed and pop culture), better Bulgarian proofreading, sound packs, themes within the flat palette, multi-impostor final guesses, per-word difficulty, more game modes. Ask the owner before big design changes; small fixes just do.

## Working style with this owner
Casual, short replies. Show results, not essays. When you finish: say what changed, what you tested, and what's still unverified.
