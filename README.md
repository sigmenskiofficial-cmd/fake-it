# What's new in V4 Chaos Edition
Hints that never give the answer away (4 difficulties), 8 game modes (Mystery Twist, Wrong Question, Double Trouble, Chaos Party…), a new charcoal + purple look and casual Bulgarian. Details, test results and limits: [docs/V4-REPORT.md](docs/V4-REPORT.md).

# What's new in 3.2
More casual words, a new home screen, a mascot with 8 new moods and 100 improvements in total: see [IMPROVEMENTS.md](IMPROVEMENTS.md).

# Fake It — offline pass-and-play impostor word game (V3.1)

One phone, 3–22 players. Civilians see a secret word, the impostor sees only a hint.
Everything is offline: no network calls, no ads, no accounts, no locked content.

## Smarter hints
- Every hint is now a short clue (2–4 words) in English and Bulgarian, written to fit the word plus 2–3 others in its category. The impostor also sees the category, except on Hard.

## What's new in V3.1 (new look)
- Party look: red grid menus, dark grid gameplay screens, thick cartoon outlines, chunky 3D buttons, Rubik display font (bundled, OFL, covers Bulgarian).
- Original cartoon characters for every player, generated from a seed (skin, hair, eyes, mouth, hats, glasses). Tap a player's face in the lobby to change it. They appear in the lobby, on the hidden card, in discussion, voting tiles, accusation and results. Player colours never use red, so a red card always means impostor.
- Categories are big 2-column tiles, voting is a 2-column grid of characters, and the home screen shows a character line-up.

## What's new in V3.0
- **Bulgarian words:** Settings → Word language plays every word, hint and final-guess answer in Bulgarian. It follows the UI language until you change it.
- **3,497 everyday words in 73 categories** (v3.2 swapped 546 obscure words for 327 casual ones; see IMPROVEMENTS.md). Earlier: 3,716 words, up from 3,162 in 62. New: Bulgarian Food, Bulgarian Traditions, Bugs, Farm, Beach & Summer, Winter & Snow, Camping & Hiking, Office Life, Toys & Childhood, Spooky Night, Detectives & Mystery. If you update from an older version, the new categories are switched on for you.
- **Undercover mode:** the impostor gets a different word from the same category and isn't told. Their card looks like everyone else's. If caught, they get the Final Chance, and their own word is never one of the 4 options.
- **Your own packs:** Categories → Create your own pack. Write one word per line and add an optional hint after " - ". The editor rejects repeated words, hints that give the word away and packs with fewer than 5 words. A word without a hint gives the impostor only the pack name.
- **Party scoreboard** on the results screen: civilian win +1, voting for an impostor +1, impostor win +2. It shows only the current players and has a Reset button. It is separate from the long-term Stats.
- **Explain button** on cards: shows the Bulgarian explanation with English words, or the explanation plus the English original with Bulgarian words. Impostors only ever get their hint translated.
- **Installable web app:** `manifest.webmanifest`, icons and a network-first offline worker (`sw.js`). It registers only on https, at the top level of the page, outside the Android app.

## Layout
- `src/www/` — the game (HTML/CSS/JS, no build step, no CDN, font bundled)
  - `js/engine.js` pure logic (rounds, roles, Undercover decoys, shuffle-bag, timer, votes, custom-pack parser, scoreboard, stats). Unit-tested.
  - `js/data.js` English word database (73 categories, 3,497 entries `[id, word, hint]`)
  - `js/bg.js` Bulgarian data: `FAKEIT_BG[id] = [explanation, hint, word]`, `FAKEIT_BG_CATS[categoryId] = name`
  - `js/i18n.js` English + Bulgarian UI strings, `js/app.js` UI and phase flow
  - `manifest.webmanifest`, `sw.js`, `icons/` for the installable web version
- `android/` — Capacitor 7 Android project (portrait, adaptive icon, FLAG_SECURE plugin, no INTERNET permission), versionName 3.0
- `tests/engine.test.js` (58 unit tests), `tests/e2e.py` (74 browser checks), `tests/e2e_v3.py` (42 browser checks for the V3 features)

## Run in a browser
`cd src/www && python3 -m http.server 8000` then open http://localhost:8000

## Put it on your phone without building an APK (web app)
1. Push this folder to a GitHub repository.
2. In the repository: Settings → Pages → Source: **GitHub Actions**. The workflow in `.github/workflows/pages.yml` publishes `src/www`.
3. Open the Pages address on the phone and choose "Add to Home screen" (Chrome) or Share → "Add to Home Screen" (Safari). After the first visit it also works offline.

## Build the APK
Needs Node 20+, JDK 21, Android SDK (Android Studio installs all of it).
```
npm install
npx cap sync android
cd android && ./gradlew assembleDebug      # -> app/build/outputs/apk/debug/app-debug.apk
```
Or push this folder to GitHub: `.github/workflows/android.yml` builds the APK and attaches it to the run.
Install: `adb install -r app-debug.apk`. For a Play Store build use a signed `bundleRelease`.

## Tests
`npm test` (engine) and, with a static server on :8765, `python3 tests/e2e.py` and `python3 tests/e2e_v3.py`.

## Rules implemented
- Roles: Fisher–Yates; 1 impostor by default, up to floor((n-1)/2) (max 5). Round, word, roles are generated once.
- Words: category chosen first, then a word never used before (shuffle-bag, persisted) until the selected pool is exhausted.
- Vote: the sole top-voted player is accused. Caught only if that player is an impostor. Ties, civilian on top, or no votes: impostors win.
  Multiple impostors: any single impostor topping the vote counts as "caught"; tie or civilian on top is an escape.
- Final Chance (on by default): caught impostor picks the word from 4 same-category options within 10 s. Correct = impostors win. Wrong/timeout/unlocked = civilians win.
- Undercover: all impostors share one decoy word from the same category (another category only if the chosen one has a single word). The decoy is excluded from Final Chance options.
- Timers: discussion fill = elapsed/total (0% at start, 50% at half, 100% at zero; an extension lowers the fill). Total never exceeds 7:00 (discussion and voting each). Wall-clock based, never runs backwards, keeps running in background unless paused.

## Known limitations (honest list)
- The Bulgarian words, hints and explanations are hand-written and short. They were checked automatically: every entry has them, no duplicates within a category, and no hint contains its word. No native speaker has proofread them. Some brand, game and show names deliberately stay in Latin letters.
- Custom packs are not translated. They show exactly what you typed in both word languages.
- Entries have no per-entry difficulty field. Difficulty is applied to the hint shown: Easy adds the first letter and length, Normal shows the stored hint, Hard shows the category only. Hint difficulty doesn't apply in Undercover mode.
- The APK was NOT built in the authoring environment (Android SDK / Gradle / Maven hosts unreachable). The Android project, native plugin and manifest are unverified on a device; the web game itself was tested in Chromium.
- FLAG_SECURE plugin and `Capacitor.Plugins.Privacy`/back-button wiring are untested on hardware.
- The offline worker and "Add to Home screen" were not tested on a real phone. The automated tests only check that the files are served and that the worker stays off over plain http.
- Haptics use `navigator.vibrate` (light pulses); no per-role feedback at reveal.
- No 120 Hz forcing: animations use transform/opacity only and follow the device refresh rate.
- Multi-impostor games: only one guess (the topped impostor) in Final Chance.
- Screen reader flow not tested with TalkBack.
