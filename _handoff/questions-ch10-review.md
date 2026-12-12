# Chapter 10 questions: review list
**456 questions** for chapter 10, driving vehicles with and without trailers (`zey-drive-content/questions/10.*.yaml`, 22 files), 59 of them true/false. Written on 2026-12-12 by agent(s) QU, QV, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/10.*.md` hold **355 testable facts**, and every one has at least one question.
- **22 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 10. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **New doubtful rule: the "right indicator" when moving off** (10.2.3-F15, p.203). Our book and the print both say to switch on the right indicator. Ethiopia drives on the right, so pulling away from the kerb means moving left, and our own 10.3.2 signals left to pull out. It is held as [CONFIRM]: keep it, change it to the left indicator, or drop it?
2. **Held back ([CONFIRM]), no questions:**
   - 10.2.x: idling 15–20 minutes, the reverse-balance clutch/accelerator, "ሳልቫትዮ", the seat "lowering" and "air cushion", and "3rd directly to 5th".
   - 10.3.x and later: the hill start "release the clutch quickly", public-transport priority "in both directions", the night-driving ban, "don't use glasses", "not looking at oncoming lights", the missing p.213 examples, and the "road length" reading.
   - Also held, as "kept as printed" or uncertain:
     - 10.3.1: the "heavy gear to stop" uphill line, ሚኒሞ, and "light gear" downhill
     - 10.3.4: "do not try to slow down or stop" uphill
     - 10.3: "whether the trailer keeps its lane"
     - 10.3.5: the 50 m reflector distance
     - 10.6: ልፍልፍነት
     - 10.5: night risk "more than three times" (it could easily be released)
3. **The 10.2.3 gear list contradicts itself, as printed:** "loaded → 1st" clashes with "loaded on level → 2nd" and "downhill → 2nd". Only the uphill case, where both agree, is tested.
4. **Tested, but close to a doubtful item:** 10.2.4-F60, "press and release the clutch quickly on a loaded climb so the vehicle doesn't roll back". It is about changing gear on a climb, but it is worded much like the hill-start item. Should it be held as well?
5. **Settled numbers, all tested:**
   - 30 seconds maximum on the starter
   - 1st or 2nd gear to move off, depending on load and slope
   - a 45° body turn when reversing
   - the 2-second rule
   - at least 6 m (one car length) per 10 km/h, with our own worked examples (q-10.2.7-019 to -022; the book gives none)
   - a 180° field of view
   - not more than 40 cm from the kerb
6. **10.7 procedures:** coupling (7 steps) and uncoupling (5 steps) are tested as first, next and last step plus full order. q-10.7-012 leaves out the step that depends on trailer type; that step is tested separately.
7. **Small text differences, not changed:**
   - "usually" vs the print's "always" for half-releasing the clutch
   - "the foot must not slip" vs "the pedal must be non-slip"
   - our own 10.2.1 opening sentence
   - both texts say mirrors show the "front" wheels when reversing, probably meaning the rear
8. **Review-list label:** the public-transport priority sentence is in 10.3.2, not 10.3.3 as `content-ch10-review.md` item 3 says.
9. **Readings questions depend on:**
   - q-10.5-022: "dip the headlights"
   - q-10.3.2-028 and -038: the printed list order is treated as the step order

Full per-agent notes follow.

## Chapter 10, agent QU (10.1–10.2.4): question review fragment

Files written (only these):
- `zey-drive-content/facts/` 10.1, 10.1.1, 10.1.2, 10.1.3, 10.2, 10.2.1, 10.2.2, 10.2.3, 10.2.4 (`.md`)
- `zey-drive-content/questions/` the same nine sections (`.yaml`)

Checks: `node tools/validate-questions.js` on the nine sections gives 0 errors and 0 warnings (195 questions). `python -I tools/question-coverage.py --prefix 10. --list` shows all nine sections as OK, with no ERROR lines.

### Counts

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 10.1 | 3 | 2 | 0 | 1 | 3 |
| 10.1.1 | 5 | 5 | 0 | 0 | 6 |
| 10.1.2 | 13 | 13 | 0 | 0 | 16 |
| 10.1.3 | 10 | 10 | 0 | 0 | 12 |
| 10.2 | 3 | 2 | 0 | 1 | 3 |
| 10.2.1 | 10 | 9 | 1 | 0 | 12 |
| 10.2.2 | 13 | 11 | 2 | 0 | 14 |
| 10.2.3 | 41 | 38 | 3 | 0 | 51 |
| 10.2.4 | 63 | 62 | 1 | 0 | 78 |
| **total** | **161** | **152** | **7** | **2** | **195** |

- Difficulty: 78 at level 1, 93 at level 2, 24 at level 3 (40/48/12 %).
- 20 TRUE_FALSE questions (10 %).
- No media: the chapter has no figures.

The settled numbers each have more than one question:
- 30 seconds on the starter: q-10.2.3-009, -010, -011, -050.
- 1st or 2nd gear by load and slope: q-10.2.3-023 to -028.
- 45° body turn: q-10.2.4-016, -017.

### [CONFIRM] facts (no questions)

- **10.2.1-F04:** the fuel tank is called "ሳልቫትዮ". Review item 11 (uncertain reading, p.201). The fuel-gauge fact itself is tested without the word.
- **10.2.2-F06:** the seat height is set "by lowering it". Review item 11. The fact "height suits leg length" (F05) is tested, without "lowering".
- **10.2.2-F08:** the seat's air cushion (የወንበሩ የአየር ከረጢት) is set to body weight. Review item 11. The seat spring (ሞላ) set to body weight (F07) is tested.
- **10.2.3-F12:** idle 15–20 minutes after starting. Review item 1.
- **10.2.3-F15 (NEW, not on the review list):** "switch on the RIGHT indicator" before moving off (p.203, "የቀኝ ፍሬቻ መጠቀም"; our book has the same). Ethiopia drives on the right, so pulling out from the right-hand kerb means moving left. Our own 10.3.2 signals **left** to pull out and right to come back in. I think this is a source error, probably copied from a left-hand-traffic text, and it is a safety claim. **Please decide:** keep it, correct it to the left indicator, or drop it.
- **10.2.3-F41:** the reverse-balance correction (rolls back → press the clutch a little; moves forward → release it). Review item 9. The other reverse-balance steps (purpose, hand brake, reverse gear, half clutch and a little fuel, releasing the hand brake gradually) are tested.
- **10.2.4-F06:** the example "from 3rd directly to 5th". Review item 11. The general "keep the gear order" rule and "do not drop from 3rd directly to 1st" are tested. The 1st-gear half reads "በቀጥታ" clearly in the print.

### Our book vs the transcription (not fixed; please review)

1. **10.2.3, balance paragraph:** our text says "ባላንስ **ብዙ ጊዜ** የሚሳካው … በግማሽ በመልቀቅ ነው" (usually). The print (pp.204–205) says "**ሁልጊዜ** ባላንስ ለመስራት በግማሽ ፍሪሲዮን ፔዳል መልቀቅ ሊሳካ ይችላል" (always). The meaning is close, but the frequency word differs. q-10.2.3-040 uses "ብዙ ጊዜ" as in our text.
2. **10.2.4, accelerator list:** our text says "እግር እንዳያንሸራትት ማረጋገጥ" (the *foot* must not slip). The print (p.209) says "የነዳጅ ፔዳል … የማያዳልጥ /የማያንሸራትት/ መሆን ይኖርበታል" (the *pedal* must be non-slip). The idea is the same, but the subject differs. q-10.2.4-059 follows our text.
3. **10.2.1, lead sentence:** "the gauges show the condition of the engine and the vehicle, so drivers must read each" was added in the rewrite; the print has no lead-in. The claim is harmless and is tested once (q-10.2.1-001).
4. **10.2.4, reversing with mirrors:** both the print and our text say to set the side mirrors to show "the **front** and side wheels" when reversing. This is odd; the rear wheels are probably meant. The questions just say "the wheels" (q-10.2.4-021).

### Other things to look at

- **10.2.3 gear list is inconsistent within itself (kept as printed).** "Loaded → 1st gear" (F21) clashes with "loaded on level ground → 2nd" (F22) and "downhill, loaded or not → 2nd" (F23). The specific rows probably override the general one.
  - No question tests "loaded → 1st" on its own.
  - F21 is tested only together with uphill (q-10.2.3-026: loaded and uphill → 1st, which both rules agree on).
  - In q-10.2.3-025 (level and loaded → 2nd) I used 4th gear rather than 1st as a wrong option, so no wrong option can be argued to be correct.
- **10.2.4-F60:** a loaded vehicle on a climb should press the clutch quickly, change gear and release quickly, so it does not roll back (q-10.2.4-072). This is a gear change while climbing, and it reads as sound advice, so I tested it. It is close in wording to review item 2 (10.3.1, releasing the clutch quickly on a hill start). Make it [CONFIRM] if you want both treated the same way.
- **Wrong options not taken from the book** (plainly wrong, but invented):
  - q-10.1.1-006: vehicle documents (insurance, sales contract, registration book).
  - Several questions use colour, price or "only X" wrong options: q-10.1.1-002/-004/-005, q-10.1.2-014, q-10.1.3-004, q-10.2.4-044/-057.
  - q-10.2.1-011 and -012 use exterior lamps from 3.1.3 (number-plate, reverse, stop and cabin lamps) as non-dashboard lights.
- **Questions that depend on a reading:**
  - The forward-balance correction (q-10.2.3-041/-042/-043) follows the print as written: moves forward → press the clutch; rolls back → release it. Only the *reverse* list is uncertain (item 9).
  - "ከባድ ማርሽ" (heavy gear) is used as in the book and is not glossed as "low gear".


## Chapter 10 practice questions: agent QV (10.2.5–10.7)

Files written (nothing else touched):
- `zey-drive-content/facts/` 10.2.5, 10.2.6, 10.2.7, 10.3, 10.3.1, 10.3.2, 10.3.3, 10.3.4, 10.3.5, 10.4, 10.5, 10.6, 10.7 (`.md`)
- `zey-drive-content/questions/` the same 13 sections (`.yaml`)

Checks: `node tools/validate-questions.js <13 sections>` gives 13 files, 261 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 10. --list` shows all 13 sections `OK`, with no ERROR lines.

### Counts

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 10.2.5 | 10 | 10 | 0 | 0 | 13 |
| 10.2.6 | 7 | 7 | 0 | 0 | 12 |
| 10.2.7 | 27 | 25 | 2 | 0 | 31 |
| 10.3 | 7 | 5 | 1 | 1 | 9 |
| 10.3.1 | 18 | 14 | 4 | 0 | 18 |
| 10.3.2 | 41 | 39 | 1 | 1 | 52 |
| 10.3.3 | 6 | 6 | 0 | 0 | 9 |
| 10.3.4 | 35 | 33 | 1 | 1 | 37 |
| 10.3.5 | 12 | 10 | 1 | 1 | 14 |
| 10.4 | 11 | 11 | 0 | 0 | 11 |
| 10.5 | 24 | 20 | 4 | 0 | 22 |
| 10.6 | 11 | 10 | 1 | 0 | 11 |
| 10.7 | 13 | 13 | 0 | 0 | 22 |
| **total** | **222** | **203** | **15** | **4** | **261** |

- Types: 222 SINGLE_CHOICE and 39 TRUE_FALSE (15%).
- Difficulty: 116 at level 1, 112 at level 2, 33 at level 3 (44/43/13%).
- Topic: `trailers` for every question. No media.

### [CONFIRM] facts (no questions)

| fact | content | reason |
|---|---|---|
| 10.2.7-F26 | The distance to keep is measured by the length of the vehicle being driven. | The print says "road length" (የመንገዱ ርዝማኔ), p.213. Our wording is a reading (review item 11). |
| 10.2.7-F27 | The book announces examples that it never prints. | Review item 8. Nothing to test. |
| 10.3-F04 | Watch in the mirrors whether the trailer keeps its lane. | Uncertain reading "ረድፍ እየያዙን⟦?⟧", p.213. |
| 10.3.1-F02 | Uphill: "if the climb is steep, engage a heavy gear to stop the vehicle". | Wording unclear, kept as printed (p.214). |
| 10.3.1-F05 | Uphill: release the clutch quickly. | Review item 2. |
| 10.3.1-F13 | Downhill: on a dangerous descent use ሚኒሞ. | Loanword not explained, kept as printed (p.214). |
| 10.3.1-F15 | Downhill: never use a "light gear" (ቀላል ማርሽ). | Ambiguous term, kept as printed (p.214). |
| 10.3.2-F33 | A public-transport driver has priority in both directions. | Review item 3. It contradicts the uphill rule. |
| 10.3.4-F21 | Uphill: do not try to slow down or stop. | Kept as printed; it is stated without conditions (p.219). |
| 10.3.5-F12 | Place the reflector at 50 m. | Review: "check against the other chapters". No other chapter of our book gives a distance for the warning triangle. The rest of that item (place a reflector and use the hazard lights) is F11 and is tested. |
| 10.5-F02 | Night driving is prohibited in our country, with no vehicle class given. | Review item 4. |
| 10.5-F03 | At night the accident risk is more than three times the daytime risk. | Kept as printed, with no source (Fork Z table, p.221). I held this back because the review lists it as "Kept". If you are happy with it, it is an easy fact to release. |
| 10.5-F06 | Cause of night accidents: looking straight at oncoming lights. | Review item 10. The print says "not looking". |
| 10.5-F23 | Night precaution: do not use glasses. | Review item 5. |
| 10.6-F11 | Keep away from "ልፍልፍነት". | Unusual word, kept as printed (p.223). Only ችኩልነት (F10) is tested. |

[SKIP]: 10.3-F07 (list of sub-sections), 10.3.2-F01 (lead sentence listing the topics), 10.3.4-F01 (added lead sentence), 10.3.5-F01 (lead-in to the list).

The settled numbers are all tested:
- the 2-second rule: 10.2.6-F04, 3 questions
- at least 6 m (one car length) per 10 km/h: 10.2.7-F18, 5 questions including worked examples
- the 180° field of view: 10.2.7-F24
- not more than 40 cm from the kerb: 10.3.5-F03, 3 questions
- distance to "the vehicle in front": 10.2.7-F16, 2 questions. One has "the vehicle behind" as a wrong option, which tests the corrected reading directly.

### Our book text against the transcription

I found no errors in our book text for these sections. Every list item and number matches the print, apart from the corrections already in the review list. Small points:
1. **Review list labelling:** "Please confirm" item 3 places the public-transport priority sentence in 10.3.3. In both our book and the print (p.217) it is in 10.3.2, under "ቅድሚያ ወደሚሰጥበት መንገድ ሲገቡ". 10.3.3 does not contain it.
2. **Repeated rules (as printed, not errors):**
   - 10.3.2 says twice that a driver entering from a feeder road gives way (F34 and F39).
   - Uphill/downhill precautions appear in both 10.3.1 and 10.3.4, with slightly different wording.
3. **Night glare in 10.5:** the cause line ("looking straight at oncoming lights", our correction) and the precaution ("do not look at oncoming lights") are consistent with each other.

### For the user to look at

1. **Uphill-priority questions and item 3:** q-10.3.1-009, q-10.3.2-031/-032/-033 and q-10.3.4-012 test "the driver going downhill gives way to the one going uphill". None of them mentions a bus or public transport, so they stay correct whatever you decide on item 3. If you confirm the public-transport exception, consider adding a question on it.
2. **Our interpretations:**
   - q-10.5-022: the right answer, "dip the headlights" (ዝቅ አድርጎ መጠቀም), is how I read "use the headlights in a way that does not disturb others". The book never says "dip".
   - q-10.2.7-019/-020/-021/-022: the 6 m rule applied to 40, 60, 50 and 30 km/h (24 m, 6 car lengths, 30 m, 18 m). The arithmetic follows "for every 10 km/h", but the book itself gives no worked example.
   - "ከባድ ማርሽ" (heavy gear) is used as the right answer for climbs, descents and slippery roads, as the book does. "5ኛ ማርሽ" and "ነጻ (ዜሮ) ማርሽ" are used as wrong options.
3. **Close to a [CONFIRM] item:** q-10.3.4-015 tests the lead sentence of the uphill part, "drive carefully so the vehicle does not slide back or stop on the climb". It is clearly printed, but it sits next to the doubtful "do not try to slow down or stop" (F21).
4. **Wrong options that are not taken from the book:** where the book offers no neighbouring fact, I used options that are wrong by common sense. Examples:
   - commercial advertisements as a "traffic sign" (10.4)
   - "drank coffee though sleepy" (10.5)
   - "70 cm from the kerb" (10.3.5)
   - "fuel stations' opening hours" (10.4)
   - "the colour of the vehicle"
   - looking straight at oncoming lights, as the wrong option in q-10.5-016 and q-10.5-022
5. **Order questions:**
   - q-10.3.2-028 (letting another vehicle overtake) and q-10.3.2-038 (changing direction) take the printed list order as the order of the steps.
   - q-10.7-012 (coupling) shortens the 7 steps to 5. It leaves out step 3/4 (front wheels straight or front height level), which depends on the trailer type and is tested separately.
   - q-10.7-020 (uncoupling) uses the 5 printed steps. "Unload a laden semi-trailer first" is tested on its own (q-10.7-013/-014), not as a step in the order.
6. **Overtaking on the left** is tested as the book states it: only on the left (q-10.3.2-008). Our chapter 1 gives no exception for overtaking on the right.


