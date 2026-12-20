# Fake It V4 "Chaos Edition": changelog, test report, limits

## Changelog (per area)

**Hint engine (top priority).**
- Each word has 3 curated association tags. 6,435 tags are shipped, in English and Bulgarian, and the impostor sees one or two of them.
- A tag is shipped only if 3+ words in the same category share it and it doesn't contain the answer, a name for it, or its translation.
- Results: Ratatouille → *Friendship* or *Family* (no more "Cooking rat"). Shrek, Spider-Man, Minecraft, Titanic, Naruto, Discord and Mario lost their giveaway hints.
- 4 difficulties:
  - Easy: two clues whose combination still fits 3+ words, plus the category
  - Normal: one clue, preferring clues 8+ words share, plus the category
  - Hard: the vaguest clue, no category
  - Expert: nothing
- The last clue used for a word is avoided next time. The first-letter clue is gone.
- Tools:
  - `tools/build-hints.js` builds the hint data from `tools/hint-src/`
  - `tools/hint-audit.js` writes the audit report

**Words and localization.**
- 546 obscure words were replaced by 327 everyday ones (done in 3.2).
- The Bulgarian UI was rewritten casually: импостър, "Дай телефона на…", "Време за обсъждане!", "Хванахте импостъра!", "Успя да ви заблуди!".
- The English copy is more casual: "Who do you think is faking?", "Let's play", "Next round".
- Hints follow the word language, and English words get an optional Bulgarian clue translation.

**Randomness.**
- A shuffle bag means no word repeats until the pool is used up.
- Never the same word twice in a row, even across a bag refill.
- Last round's category is avoided, and the first speaker never repeats.
- Optional fair impostor rotation.
- All randomness can be seeded for tests.

**Design.**
- Charcoal (#0B0B12) and purple (#8B5CF6) tokens, with warm red for the impostor (#F05268) and soft green for civilians (#43C59E).
- No grid background, soft depth, pill buttons with a spring press, and a pulsing Play button.
- Selected categories get a ring in their own colour.
- Tokens are defined in the "V4 Chaos Edition design system" block at the end of `css/app.css`.

**Modes.** Every mode has rules on the mode screen, player limits, its own resolution and tests.
- Classic
- Blind Impostor (category optional)
- Undercover, using 126 curated pairs such as Pizza / Burger. The majority side is random.
- Double Trouble: 2+ impostors, an option for them to know each other, and an option to keep voting until all are caught.
- Mystery Twist: 10 twists, with a frequency setting and the twist revealed at the end:
  - Nobody Is Faking
  - You're All Faking
  - Secret Partners
  - Double Agent (bonus point)
  - Hidden Majority
  - Reverse Undercover
  - One Word Only
  - Silent Round
  - Speed Trap (the clock is cut to 20 s halfway)
  - The Last Chance
  The "Nobody is faking" and "Everyone is faking" votes only appear in Mystery rounds.
- Wrong Question: 60 question pairs in EN and BG, both revealed at the end.
- Chaos Party: a random compatible mode plus one public rule each round.
- Sudden Death: 45 s to talk, 30 s to vote, 8 s for the final guess.

**Session.**
- Rounds per party (3, 5, 10 or ∞) with final standings and fun titles.
- Saved setups (Custom Party presets), saved groups (deleting one asks first) and custom pack export.
- A "Specialist" category pick.

## Test report (actually run, December 2026)

| Suite | Result |
|---|---|
| `npm test` (engine and content unit tests, incl. a 5,000-round simulation) | 93 passed, 0 failed |
| `node tools/simulate.js 100000 42` | 100,000 rounds, 0 invariant failures, 27 s |
| `python3 tests/e2e.py` (core flow, Playwright/Chromium) | 75 checks, 0 failed, 0 JS errors |
| `python3 tests/e2e_v3.py` | 42 checks, 0 failed |
| `python3 tests/e2e_v32.py` | 47 checks, 0 failed |
| `python3 tests/e2e_v4.py` (modes, twists, elimination, hint levels, groups, BG copy) | 38 checks, 0 failed |
| Hint audit (`docs/hint-audit.md`) | 6,435 tags: 2,183 balanced, 4,252 possibly obvious, 0 obvious, 0 critical |

What the simulation checks:
- impostor counts and the civilian majority
- player limits per mode
- no word twice in a row
- the first speaker never repeating
- decoys and questions
- blind impostors never getting a hint
- double agent correctness
- vote validation
- tally totals
- elimination ending
- points range

Its win rates mean nothing, because the ballots are random.

**How it was tested:** automated tests in desktop Chromium at phone sizes (390×844, 320×568, and landscape for the rotate cover). The APK is built by GitHub Actions on every push.

**Not verified:**
- No Android emulator or physical device was available here, so installing the APK, gestures on a real touchscreen, FLAG_SECURE screenshot blocking, the back button, vibration, audio focus and TalkBack were not tested.
- Android lint and instrumentation tests are not part of the workflow.

## Build instructions
- Web: open `src/www/index.html`, or serve the folder.
- Tests: `cd src/www && python3 -m http.server 8765`, then `npm test` and the `python3 tests/e2e*.py` suites.
- After editing `tools/hint-src`, run `node tools/build-hints.js write && node tools/hint-audit.js --report docs/hint-audit.md`.
- APK: push to `main`. GitHub Actions builds it and attaches `FakeIt.apk` and `FakeIt-V4-Chaos-Edition.apk` (the same file) to the "latest" release.

## Known limitations (honest)
- **Signing:** builds are debug-signed with a key GitHub creates fresh each time, so V4 cannot update an installed 3.x app. Uninstall first. A stable signing key needs the owner's approval to store a key in the repo's secrets.
- **Word count:** 3,497 words, short of the brief's 5,000 target. Words were not padded just to hit the number.
- **Hints:** each word has 3 tags (2–4 after filtering), not a fully hand-reviewed set of alternatives. 30 words have no usable tag yet and fall back to the category (listed in `docs/hint-build.md`).
- **Review:** the Bulgarian tags and copy were written by an AI and not proofread by a native speaker. The ambiguity numbers measure the curated tags, not meaning, so playtesting is still needed.
- **Not built:**
  - free-text final guess (multiple choice only)
  - typed answers in Wrong Question
  - background music (there is no music, so there's no music toggle)
  - importing packs from files (paste the text into the pack editor instead)
  - joining between rounds outside "Edit party"
