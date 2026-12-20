# Fake It V4 "Chaos Edition" checklist

This is a working list so the work can resume if a session stops. The stack stays as it is: plain HTML/CSS/JS, Capacitor Android, and the APK built by GitHub Actions. The brief mentions Kotlin/Compose, but this project has never used them, so there is no rewrite.

Checkpoint before V4: git tag `v3.2-checkpoint`.

## Phase 1: inspect and preserve
- [x] Checkpoint tag made
- [x] Leak inspection: real leaks found (Ratatouille → "Cooking rat", Shrek → "Green ogre", Spider-Man → "Web slinger"…)

## Phase 2: hint engine, vocabulary, localization
- [x] Hint tags: 3,497 words tagged with broad associations (`tools/hint-src/*.txt`, 605 tags translated in `vocab.txt`)
- [x] Build step `node tools/build-hints.js write`: ships only translated, leak-free tags shared by 3+ words of the same category
- [x] Auditor `node tools/hint-audit.js --report docs/hint-audit.md`: critical / obvious / possible / balanced / vague
- [x] 4 difficulty levels: easy (2 tags, or the most pointed tag, + category), normal (1 tag + category), hard (1 vague tag, no category), expert (nothing)
- [x] Recently used hint per word is avoided; the first-letter clue is removed (the brief bans it)
- [x] Regression tests: Ratatouille, the brief's leak list, combinations fit 3+ words, no critical leaks
- [ ] 30 words still have no usable tag (see docs/hint-build.md) and fall back to the category only
- [ ] Multiple *curated* hints per word beyond 3 tags; a Bulgarian review of the tags by a native speaker
- [x] Casual Bulgarian UI copy pass (импостър, "Дай телефона на…"); counts are always 3+, so one plural form fits
- [x] Familiarity via category picks: Everyday / Party & pop / Kids / Bulgarian / Specialist / Everything (default Everyday)

## Phase 3: randomization, state, voting
- [x] No same word in consecutive rounds after a bag reset; last category avoided; first speaker anti-repeat
- [x] Fair-role switch (3.2), unbiased when off
- [x] Per-mode vote resolution (nobody/everyone votes, elimination, double agent bonus)

## Phase 4: visual redesign
- [x] Charcoal + purple design system, pill buttons, spring press, Play pulse, no grid
## Phase 5–6: modes
- [x] Blind, Undercover (126 curated pairs), Double Trouble (+know each other, +elimination), Mystery Twist (10 twists, frequency), Wrong Question (60 EN/BG pairs), Chaos Party, Sudden Death, Custom setups
## Phase 7: motion, audio, haptics
- [x] Identical public sound/vibration for every role (tested); Speed trap alarm + buzz; reduce motion covers new animations
- [ ] Background music (none exists, so there's no music toggle)
## Phase 8: session
- [x] Rounds per party (3/5/10/∞) + final standings and titles; saved setups; saved groups (confirm delete); pack export
- [ ] Free-text final guess; typed answers in Wrong Question; importing packs from files
## Phase 9: testing
- [x] 100,000-round simulation, 0 failures; e2e_v4 per mode; 93 unit tests
- [ ] Android emulator / device tests (not available here)
## Phase 10: release
- [x] Actions publishes FakeIt-V4-Chaos-Edition.apk (debug-signed)
- [ ] Stable signing key (needs the owner's OK to add a repo secret)

## Known limits
- The APK is debug-signed with a key GitHub creates fresh for each build, so it can't install over 3.x. Uninstall the old app first.
- The tag ambiguity numbers measure the curated tags, not meaning. Playtesting is still needed.
