# Fake It 3.2: 100 improvements

All 100 are built and covered by tests (`npm test`, `tests/e2e.py`, `tests/e2e_v3.py`, `tests/e2e_v32.py`).

## Words: more casual, less nerdy (1–12)
1. Removed 546 obscure words (Ceres, Kohlrabi, Theremin, Pachycephalosaurus, Magna Carta, Weimaraner…).
2. Added 327 everyday words that people actually say.
3. Internet Culture is now current slang: Brainrot, Aura, Delulu, Mewing, 6-7, Italian brainrot, Chill guy, POV.
4. Relationships has dating slang: Situationship, Red flag, Green flag, Left on read, Date night.
5. Everyday Bulgarian words: Дюнер, Пищов, Цаца, Компот, Нескафе, Сушилник, Двойка, Бягане от час.
6. Bulgarian traditions people really do: Наздраве, паричка в баницата, обяд при баба, пу-пу за късмет, хвърляне на кръста.
7. The Bulgaria category is up to date for 2026: Euro, NDK, Vitosha Boulevard, Golden Sands, Chalga.
8. Holidays are local: Student Day, Gergyovden, Nikulden, Last bell, Summer holidays (instead of Burns Night and Bastille Day).
9. Sports are ones people play: Gym, MMA, Kickboxing, Mini golf, Yoga (instead of Javelin, Bobsled and Curling).
10. Dinosaurs is kid-friendly, with no 20-letter Latin names.
11. Music and sports stars are fresh: Bad Bunny, Sabrina Carpenter, Azis, Lamine Yamal, Khabib, Messi.
12. Every new word has an EN and a BG word, a 2+ word hint in both languages and a Bulgarian explanation, all checked by the no-leak rules.

## Mascot (13–31)
13. New mood: **wave**.
14. New mood: **wink**.
15. New mood: **think** (with thought bubbles).
16. New mood: **shock**.
17. New mood: **sleep** (with floating Z's).
18. New mood: **laugh**.
19. New mood: **nervous** (sweat and shiver).
20. New mood: **spin**.
21. Tap the mascot on the home screen for 6 different reactions, each with a sound and a little buzz.
22. A speech bubble with 12 funny lines in EN and BG that changes on its own.
23. The mascot waves when you open the app.
24. Ready screen: the mascot winks at you.
25. Discussion: the mascot follows the timer. It thinks while the clock runs, sleeps when paused and panics when time is up.
26. Final Chance: the mascot is nervous.
27. How to Play: the mascot waves.
28. Empty category search: the mascot is thinking.
29. Empty stats: the mascot is asleep.
30. Settings → About: the mascot winks.
31. "Reduce motion" stops every mascot animation.

## Home screen (32–47)
32. The logo fits on one line, which frees space.
33. EN/BG switch right on the home screen.
34. Sound on/off button on the home screen.
35. A "Last party" card shows your saved players.
36. **Quick start**: one tap goes straight to the cards with the last party.
37. Tap a character card to draw a new random character.
38. The Categories button shows how many categories are on.
39. The Stats button shows how many games you've played.
40. Win chips: civilian wins and impostor wins.
41. Slowly floating question marks in the background.
42. Version label.
43. Android back on the home screen: press twice to exit, with a hint.
44. Fits on tiny phones (320×568) without scrolling.
45. Long Bulgarian labels shorten neatly instead of overlapping.
46. The speech bubble pops in.
47. The mascot card is bigger and sits in front.

## Gameplay (48–68)
48. **Fair impostor rotation**: last round's impostor isn't picked again right away.
49. Round counter (Round 2, 3…) on the cards, discussion and results.
50. Question helper with 22 prompts in EN and BG for when the table goes quiet.
51. Tap the big clock to pause or resume.
52. Space bar pauses or resumes on a keyboard.
53. In the last 10 seconds the clock pulses yellow.
54. The phone buzzes at 0:10 and 0:05.
55. Progress dots on the card-passing screen.
56. Progress dots on the voting screen.
57. The vote button names the pick ("Vote Mira").
58. Drumroll ticks before the accusation stamp.
59. Confetti in the winner banner, in team colours.
60. A "Spotted the faker" row in the results.
61. A crown for the scoreboard leader.
62. **Share result** opens the phone's share sheet, or copies the text.
63. Lobby: shuffle the player order.
64. Lobby: clear all names, after a confirmation.
65. Lobby: quick impostor count chips for 5+ players.
66. The screen stays awake while cards are passed around.
67. Fair rotation only applies when the same players play again.
68. The results buttons are more compact, which leaves more room for the results.

## Categories (69–75)
69. Quick picks: Everyday, Party & pop, Kids, Bulgarian, Everything.
70. The quick-pick chip lights up when your selection matches it.
71. New players start on **Everyday**, so the first game uses words everyone knows.
72. Each category tile shows how many of its words are still new.
73. Existing players keep their own selection after the update.
74. The quick picks scroll sideways on small phones.
75. An empty search shows a friendly empty state.

## Settings & stats (76–86)
76. Settings are grouped: Game, Timers, Sound & feel, Language, Look, Data, About.
77. New 1.5 min discussion option.
78. Text size: Large.
79. Theme: Auto (follows the phone).
80. Reset word history, so every word counts as new again.
81. Fair rotation switch.
82. Each hint difficulty explains what it does.
83. An About line: version, offline, no ads, no accounts.
84. The browser bar colour follows the theme.
85. Win rates (%) in Stats.
86. Two new How to Play tips: good clues and bluffing.

## Polish & tech (87–100)
87. Small toast messages (shuffled, copied, cleared…).
88. A "Turn your phone upright" cover when a phone is held sideways. This also stops sideways peeking.
89. New sounds: pop and whoosh.
90. Accessibility: labels and pressed states on new buttons, a live speech bubble, toast role=status.
91. "Reduce motion" covers all new animations, including confetti, pulse and bubble.
92. Android version 3.2 (versionCode 4).
93. The offline cache version is bumped, so the web app updates cleanly.
94. 4 new unit tests: fair rotation ×2, valid presets, removed words stay removed.
95. A new browser test suite, `tests/e2e_v32.py`, with 47 checks.
96. Older tests updated for the new behaviour (rotation, fresh install, 11 tips).
97. The word data is re-validated: no hint leaks, no duplicates, 40+ words per category, every hint 2+ words.
98. Category presets are checked against real category ids in a test.
99. Quick start opens Categories if none are selected, instead of failing.
100. README and the Claude Code handoff (CLAUDE.md) are updated for 3.2.
