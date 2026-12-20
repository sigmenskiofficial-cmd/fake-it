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
- [ ] Casual Bulgarian UI copy pass (импостър, "Дай телефона на…"), plurals
- [ ] Familiarity setting (everyone knows / casual / pop culture / specialist / mixed)

## Phase 3: randomization, state, voting
- [ ] No same word in consecutive rounds after a bag reset; first speaker anti-repeat
- [ ] Fair-role switch exists (3.2), plus an unbiased mode when it's off
- [ ] Per-mode vote resolution (no-impostor vote, multi-impostor)

## Phase 4: visual redesign (charcoal + purple tokens)
## Phase 5–6: modes (Blind, Double Trouble, Mystery Twist, Wrong Question, Chaos Party, Sudden Death, Custom presets)
## Phase 7: motion, audio, haptics
## Phase 8: rounds per session, titles, saved groups, custom pack import/export
## Phase 9: simulations (100k rounds), UI tests per mode
## Phase 10: APK `FakeIt-V4-Chaos-Edition.apk`, signing

## Known limits
- The APK is debug-signed with a key GitHub creates fresh for each build, so it can't install over 3.x. Uninstall the old app first.
- The tag ambiguity numbers measure the curated tags, not meaning. Playtesting is still needed.
