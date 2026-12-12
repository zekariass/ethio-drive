# Chapter 1 questions: review list

**538 questions** for chapter 1 (`zey-drive-content/questions/1.*.yaml`, 34 files): 455 multiple choice and 83 true/false. Difficulty: 231 easy, 251 medium, 56 hard. Written by six parallel writers on 2026-12-11, imported and published as release v13 (dev database) so they can be tried in the app.

**Coverage:**
- **Fact checklists:** written first, one per section, in `zey-drive-content/facts/1.*.md`. They hold 379 testable facts, and every one has at least one question. Key facts (speed limits, right of way, licences, penalties, easily confused signs) have two or three.
- **Every sign has an image question,** except those held back below.
- **Check it yourself:** `python tools/question-coverage.py --prefix 1. --list` (run from `zey-drive-content/`).
- **34 facts are marked [CONFIRM]** and have **no questions** yet. They are the points on the chapter 1 "please confirm" list (`_handoff/content-ch01-review.md`), plus a few new ones found while writing. Once you confirm a point, questions for it can be added quickly.

Answer-option lengths were balanced afterwards (2026-12-12), so the correct answer is not given away by being the longest option. Check with `node tools/option-length-report.js`.

## Please look at first

1. **Held back, no questions written ([CONFIRM]):**
   - Police hand signals: all 7 gestures (1.1.4.2). The directions come from poor drawings, so check them against the police manual. Only 3 general police questions exist for now.
   - Junction lane distances, 50 m vs 30 m (1.1.3.2). Questions test the rule but not the distances.
   - Paint and roadside markers (1.1.3.3):
     - who gets priority at the give-way paint
     - the "direction paint" definition, and whether posts and boards belong under it
     - that posts and boards stand on the outer edge of a bend
     - improper parking in a painted bay
   - Pedestrian-light purpose (p.27, garbled) and the right-hand-drive left-turn hand signal (p.33, garbled).
   - Sign 8, bends (1.1.1): "keep the left lane on a left bend" reads as moving towards oncoming traffic.
   - Sign 22 (1.1.2): the book says no stopping, while the convention says no parking. Its image is not used anywhere.
   - Sign 24 (1.1.2) and 1.1.2.3 sign 4: the book gives the same meaning to two signs.
   - 1.1.2.3 sign 8: the book says *minimum* speed, but our image shows a red-bordered disc, which reads as a *maximum*.
   - Overtaken driver must not speed up (1.2.2), and no stopping opposite a stopped vehicle on roads up to 12 m (1.2.4).
   - 1.2.5 white-light fragment. 1.2.7: reversing at junctions and islands, lane change "not dangerous", middle lane, one-way→two-way left turn, traffic-island side.
   - Licence codes ህ1/ህ2 vs ሀ1/ሀ2, minimum ages 18/20/24 and school grades 4/8/8 (1.4.1). Those categories are asked by name only. Also the missing 4th-repeat penalty (1.4.5).
2. **Sign images to fix or check:**
   - `signs/1.1.2/25.png` (customs stop) has meaningless Ethiopic text. Its questions ask only about the meaning. Regenerate the image.
   - 1.1.2.3 sign 8: the image may need redrawing (see above).
   - 1.1.2.4 images 4 and 7: image 4 shows a tent but means "tourists' rest village", and sign 7 means trailer homes and camping. Check both against the print.
3. **Our book text, corrected while writing:**
   - 1.1.3.2 zebra crossing: our text said the driver must "always **stop** and give way". The print says only "always give priority", so "stop" was removed from the text, the fact and two questions.
   - No other number or rule differed from the transcription.
4. **Readings that some questions depend on:**
   - 1.3.3 roadside repairs: one printed sentence is split into two rules. Keep out of the road unless there is no other way, and use a reflective sign even then. (q-1.3.3-002, -004, -005)
   - 1.3.1: "behind a stopped vehicle" is our reading of a garbled sentence. (q-1.3.1-009)
   - 1.2.3 intro: "only as far as the duty requires" is applied to all emergency-vehicle permissions. In the print it sits only in the turning bullet.
5. **Wrong options that are not from the book:**
   - a few use distances the book doesn't give (60 cm, 80 cm, 1 m, 20/30/50/200 m), each clearly wrong by the book
   - one question gives "ambulance" as an example of an emergency-service vehicle
   - the speed-table scenarios avoid exactly 3,500 and 7,500 kg, because the table is ambiguous at those boundaries
6. **Licence list:** the book's **ደ3** category (dry cargo with trailer, or low-bed) is not in `licence-categories.yaml` (there is no DRY3). Add it?

## Fixed in the app and backend while doing this

- **Pictures as answer options** did not show for images bundled in the app (practice), or at all (mock test and mock answers). Fixed: `OptionCard` now takes any image source, and practice, mock run and mock answers pass `resolveMedia(...)`. Six 1.1.1 questions use picture options.
- **Importer crash on emoji:** a YAML file failed ("Range [1024, 1024 + 1) out of bounds") when the 📖 in an explanation fell on the YAML library's 1024-character read boundary. Fixed in `ContentFolderParser`: characters outside the basic plane are swapped for a private-use token before parsing and restored afterwards. Tested with an emoji at every offset around the boundary.

Full per-writer notes follow.

## Fork QA: 1.1 and 1.1.1 (warning signs)

| Section | Facts | Testable | [CONFIRM] | [SKIP] | Questions |
|---|---|---|---|---|---|
| 1.1 | 4 | 3 | 0 | 1 | 5 |
| 1.1.1 | 66 | 65 | 1 | 0 | 78 |

Coverage: every testable fact in both sections has at least one question (`tools/question-coverage.py` shows OK). The importer dry run found no errors in `questions/1.1.yaml` or `questions/1.1.1.yaml`.

What is in 1.1.1 (78 questions):
- Every one of the 53 signs has an image question ("what does this sign mean?"), with wrong options taken from other warning signs that look or sound alike.
- Easily confused signs get a second question: 4/5/6/42 (junctions), 8–11 (bends), 13/14/18 (railway crossings), 19/20/32/37 (people), 38/39 (divided road), 40/41 (stop/give way ahead), 44/45/2 (people at work), and the reversed chevron board (26).
- Sign 16 (countdown markers): its meaning plus 250 m, 170 m and 100 m (closest).
- Actions from the book: sign 3 (stop, give way), sign 9 (keep the right lane), sign 14 (stop and check for a train), sign 15 (heavy gear).
- The intro: triangle shape, red border, black picture on white, purpose.
- 6 TRUE_FALSE questions. 6 "which sign means …?" questions whose options are images.
- The existing q-1.1.1-001…012 are kept with the same codes. They are rewritten into the gender-neutral voice and cite facts. Three wording changes:
  - 011 used "ሁሉም መልስ ናቸው". It now asks which sign means an unguarded railway crossing, with four sign images as options.
  - 002 and 005: advice that is not in the book was dropped from the explanations (avoid sudden braking/steering; brake fade; the % number on sign 15).

### [CONFIRM] facts (no question written)
- **1.1.1-F164, sign 8:** the book says to "keep the left lane" when the road bends left. In right-hand traffic this reads as moving towards oncoming traffic. Confirm the intended meaning (probably "keep to your own lane") before testing it. The right-bend rule (sign 9, keep the right lane) is tested.

### Not marked [CONFIRM], but please glance at
- **Sign 16:** the review list noted the print's "repeated railway crossing" wording. The questions only test what is certain: the markers warn of a nearby railway crossing, and the bars mean 250 / 170 / 100 m.
- **Wrong options:** sign 23 ("!", general danger) and sign 17 (a plain railway crossing) are never used as wrong options, because they could be argued true for other signs. For the same reason, sign 42 and sign 5 are never used as wrong options for each other.

### Errors found in our book text
None. Table 1.1 and both intros match the transcription.

### Problem outside my sections (for the coordinator)
- **The mock-test screens don't show option images.** `MockTestRunScreen.tsx` (around line 304) and `MockAnswersScreen.tsx` pass `text` to `OptionCard` but not `imageUri`. The practice screen does pass it. The 6 image-option questions in 1.1.1 (q-1.1.1-011, -070 to -074) will show empty options in a mock test until the mock screens pass `imageUri`, as `PracticeSessionScreen.tsx` does.
- **`tools/question-coverage.py`:** I added `sys.stdout.reconfigure(encoding="utf-8")`, because `--list` crashed on the Windows console when printing Amharic.

### Notes
- Spelling follows the chapter 1 book files (ሠራተኞች, መሣሪያዎች, ሦስት, ሕፃናት), so the terms match what learners read.
- The questions are generated by `C:/Users/zemae/AppData/Local/Temp/claude/s/148647260941/scratchpad/gen_q_111.py`. To change them, edit the YAML directly.

## Chapter 1 questions, fork QB: 1.1.2, 1.1.2.2, 1.1.2.3, 1.1.2.4 (road signs except warning signs)

| Section | Facts | Testable | [CONFIRM] | Questions |
|---|---|---|---|---|
| 1.1.2 (prohibiting signs, Table 1.2) | 42 | 39 | 2 | 59 |
| 1.1.2.2 (mandatory, Table 1.3) | 7 | 7 | 0 | 10 |
| 1.1.2.3 (priority, Table 1.4) | 11 | 8 | 2 | 13 |
| 1.1.2.4 (informational, Tables 1.5–1.6) | 14 | 14 | 0 | 16 |
| **Total** | 74 | 68 | 4 | **98** |

Every testable fact is covered (`tools/question-coverage.py` shows OK for all four sections). 10 questions are true/false. Difficulty: 46 easy, 43 medium, 9 hard. Every sign except the 4 [CONFIRM] ones has at least one image question. Easily confused signs have extra scenario questions: closed road vs no entry, >2-wheel motor vehicles vs all motor vehicles, total weight vs axle load, width/height/length, no parking (P crossed) vs no stopping (X), stop vs give way, priority road vs its end, bicycles-only vs no bicycles, explosive loads permitted vs forbidden, minimum speed. No correct option is noticeably longer than the others (checked by script). Files are parsed with js-yaml: one correct option each, quoted sections, explanations present.

### [CONFIRM] facts (no questions written)

- **1.1.2 sign 22** (blue disc, one red slash; F27): the book says stopping is completely forbidden. Under the Vienna Convention this sign means no parking, and sign 28 (the X) is no stopping. This is ch01 review item 7. Its image is also kept out of every other question, because by the book its meaning equals sign 28's.
- **1.1.2 sign 24 and 1.1.2.3 sign 4** (red/black opposing arrows; F29 and F06): the ch01 review notes, "kept as printed, please check", that the two tables give the same meaning for two signs. Our redrawn images are identical, and the meaning (give way to oncoming traffic) matches the convention. Once you confirm it, both can be unlocked with one question each.
- **1.1.2.3 sign 8** (lane with "50"; F10): the book says this sign makes drivers in that lane drive *above the minimum speed*. Our redrawn image `media/signs/1.1.2.3/8.png` shows a red-bordered roundel, which is the maximum-speed style. A learner would read it as the opposite. Check the original print picture; the image may need redrawing.

### Points to look at (questions were written)

- **Sign image `media/signs/1.1.2/25.png`** (customs stop) still has meaningless Ethiopic text above "DANGER". Questions q-1.1.2-041 and -042 use it and ask only about the meaning. Regenerate the image.
- **Give-way triangle (1.1.2.3 sign 5):** the ch01 review flagged the print's "በመንገደኛ መንገድ ላይ ለተላላፊ" as unclear. The questions test only the core meaning (give way to vehicles and road users passing, and go on carefully). None depends on the unclear "pedestrian road" detail.
- **1.1.2.4 sign 4 vs sign 7:** image 4 shows a tent and is labelled "tourists' rest village". Image 7 shows a caravan and is labelled "trailer homes *and camping tents*". A learner could take the tent picture to be sign 7. Their meanings are never used as distractors for each other, but check the images against the print.
- **1.1.2.2 sign 4** (circular arrows): the book's meaning (give way to vehicles already in the roundabout) is tested as printed.

### Errors found in our book text

None. All 63 sign meanings and the intro rules in `book/ch01/1.1.2*.md` match `materials/transcribed/1.1.2.md`.

### Note outside this fork's scope

Images on answer options (`options[].media`) don't render reliably in the app. In practice mode, `PracticeSessionScreen` only shows an option image when the media resolves to a `{uri}`, and bundled media resolve to a `require()` number. The mock-test screens don't render option images at all. So no question here uses image options. "Which sign means …" is handled with image-stem and scenario questions instead.

## Chapter 1 questions: fork QC (1.1.3–1.1.3.3, 1.1.4–1.1.4.4)

Files written:
- Fact checklists: `zey-drive-content/facts/1.1.3.md`, `1.1.3.1.md`, `1.1.3.2.md`, `1.1.3.3.md`, `1.1.4.md`, `1.1.4.1.md`, `1.1.4.2.md`, `1.1.4.3.md`, `1.1.4.4.md`.
- Questions: `zey-drive-content/questions/` with the same section names (`.yaml`).
- The questions were generated from `scratchpad/qc_gen.py`, so the formatting is identical throughout.

There are no pictures, because these sections' figures (FIG-1.1.3-xx and FIG-1.1.4-xx) are not linked yet. Every question is `status: published`.

| Section | Facts | Testable | [CONFIRM] | [SKIP] | Questions | TRUE_FALSE |
|---|---|---|---|---|---|---|
| 1.1.3 | 3 | 2 | 0 | 1 | 2 | 1 |
| 1.1.3.1 | 8 | 8 | 0 | 0 | 9 | 2 |
| 1.1.3.2 | 21 | 19 | 2 | 0 | 27 | 6 |
| 1.1.3.3 | 20 | 16 | 4 | 0 | 22 | 2 |
| 1.1.4 | 2 | 1 | 0 | 1 | 1 | 0 |
| 1.1.4.1 | 23 | 22 | 1 | 0 | 30 | 6 |
| 1.1.4.2 | 10 | 2 | 8 | 0 | 3 | 1 |
| 1.1.4.3 | 11 | 10 | 1 | 0 | 13 | 1 |
| 1.1.4.4 | 9 | 8 | 0 | 1 | 9 | 2 |
| **Total** | **107** | **88** | **16** | **3** | **116** | **21 (18%)** |

`tools/question-coverage.py` reports every section as OK, with no ERROR lines. The importer dry run on the whole folder passes: DRY RUN OK, 538 questions in total, my files included.

### [CONFIRM] facts (no question written)

- **1.1.3.2 F17, F18:** the 50 m and 30 m junction distances (ch01 review item 8). Questions on junction lanes test only the rule (choose the lane before the solid part; no lane change or overtaking inside it), not the distances.
- **1.1.3.3 F06:** "improper" parking in a painted bay means parking across the lines. That reading comes from drawing FIG-09, not the print.
- **1.1.3.3 F13:** the definition of direction paint ("no driving in dotted-paint areas") and the classing of marker posts and chevron boards under it (p.25). The posts' colour and placement and the boards' purpose are tested, without calling them "paint".
- **1.1.3.3 F18:** the posts and board stand on the *outer* edge of left and right bends. This comes from the drawings, and the caption directions are still to be checked.
- **1.1.3.3 F20:** who gets priority at the give-way paint ("ለተላላፊ"). The question asks only "give priority and drive carefully".
- **1.1.4.1 F03:** the purpose of the pedestrian light. The p.27 sentence is garbled.
- **1.1.4.2 F02–F05, F07–F10:** all seven police gestures, and "directions are relative to the officer" (ch01 review item 9). Only two general rules are tested: what police hand signals are for, and where to stop when signalled to stop.
- **1.1.4.3 F06:** the right-hand-drive *left*-turn signal (the p.33 heading is garbled).

### Errors in our book text compared with the transcription

None that change a rule. One small difference:

- **1.1.3.2, zebra crossing:** our text says the driver must "always **stop** and give way" (ቆሞ ቅድሚያውን … መስጠት). The print says only "always give priority" to pedestrians moving on the crossing. Stopping is the evident way to give priority, and the questions follow our text (q-1.1.3.2-003, -004). Change the book text if you want it literal.

### Importer bug found (backend, needs a fix)

The dry run first failed on `questions/1.1.4.1.yaml` with `YAML: Range [1024, 1024 + 1) out of bounds for length 1024`.

- **Cause:** SnakeYAML's stream reader reads 1024 UTF-16 characters at a time. It breaks when a character outside the basic plane, like the 📖 emoji in every explanation (a surrogate pair), starts on the last character of a buffer, at UTF-16 index ≡ 1023 mod 1024.
- **Workaround:** I lengthened the file's header comment by a few characters. A check of every file in `questions/` now shows no file with a surrogate at such an index, and the dry run passes.
- **Risk:** any future edit can trigger this in any question file (and possibly section files) more or less at random.
- **Possible fixes:**
  1. Upgrade SnakeYAML in `zey-drive-be`, or read the file into a String and pass it as one block.
  2. Drop 📖 from explanations and use a BMP character or the plain text "(ክፍል 1.1.4.1)".

  Until then, check files with this one-liner from `zey-drive-content`:
  `python -c "import glob;[print(p) for p in glob.glob('questions/*.yaml') if any((u%1024==1023) for u in (lambda s:[sum(2 if ord(c)>0xFFFF else 1 for c in s[:i]) for i,c in enumerate(s) if ord(c)>0xFFFF])(open(p,encoding='utf-8').read()))]"`

### For the user to look at

1. **1.1.4.2 police signals:** there are only 3 questions until the gestures are checked against the police manual. Once they are confirmed, each of the 7 gestures should get 1–2 questions, ideally with redrawn images.
2. **Junction distances (50 m / 30 m), give-way paint "to whom", and the outer-edge placement of posts and boards:** each needs a decision, and each will get questions once settled.
3. **TRUE_FALSE share:** 18%, slightly above the 10–15% target. The extra are mostly "trap" statements on key rules: a zebra crossing in heavy traffic, U-turns on one-way roads, wrong-lane changes inside the solid section. They can be turned into multiple choice if you prefer.

## Chapter 1 questions, fork QD: 1.2, 1.2.1, 1.2.2, 1.2.3, 1.2.4

| Section | Facts | Testable | [CONFIRM] | [SKIP] | Questions | True/false | Difficulty 1/2/3 |
|---|---|---|---|---|---|---|---|
| 1.2 | 3 | 2 | 0 | 1 | 2 | 0 | 2/0/0 |
| 1.2.1 | 29 | 29 | 0 | 0 | 42 | 4 | 21/16/5 |
| 1.2.2 | 10 | 9 | 1 | 0 | 17 | 4 | 5/9/3 |
| 1.2.3 | 8 | 8 | 0 | 0 | 12 | 3 | 3/6/3 |
| 1.2.4 | 11 | 10 | 1 | 0 | 15 | 4 | 5/8/2 |
| **Total** | **61** | **58** | **2** | **1** | **88** | **15** | **36/39/13** |

All 58 testable facts are covered: `tools/question-coverage.py` shows OK for all five sections. The importer dry run is OK for the whole folder.

Files:
- Checklists: `zey-drive-content/facts/1.2.md`, `1.2.1.md`, `1.2.2.md`, `1.2.3.md`, `1.2.4.md`
- Questions: `zey-drive-content/questions/1.2.yaml`, `1.2.1.yaml`, `1.2.2.yaml`, `1.2.3.yaml`, `1.2.4.yaml`

### Speed-limit table (1.2.1)

Every one of the 12 cells has its own direct question. The key limits are also asked in other ways:
- 100 km/h has 3 questions: direct, a "country-to-country road" scenario, and "which vehicle and road".
- 60 km/h (light vehicles in town) has 3: direct, a 2000 kg car scenario, and a true/false that says class 3 = town = 60.
- 30 km/h (heavy vehicles in town) has 2: direct, and a 12,000 kg truck scenario.
- 80 km/h has 2, and 50 km/h (heavy vehicles, class 2) has 2.
- "Which vehicle may …" questions cover 40 km/h in town and 70 km/h on class 1.

Scenario weights avoid the boundary values 3500 and 7500 kg, because the table is ambiguous at exactly those weights.

### [CONFIRM] facts (no question written)

- **1.2.2-F01:** the overtaken driver must *not* speed up. The print's verb is missing (ch01 review item 2). The neighbouring "keep to the right when being overtaken" rule is clear in print and is tested.
- **1.2.4-F10:** "do not stop opposite another stopped vehicle unless the road is wider than 12 m". This is on the ch01 review's "Kept as printed but unclear" list, because "ከሌላ ተሽከርካሪ ተቃራኒ አንፃር" is ambiguous. "12 m" is not used anywhere, not even as a wrong option.

### Our book text compared with the transcription

All numbers match the print:
- the 12 speed cells
- the three road classes
- 100 m behind emergency vehicles
- 40 cm from the kerb
- 12 m road width
- 50 m visibility

I found one point to note. It needs no fix, and I wrote no question on it:
- **1.2.3 intro:** our text says the emergency-vehicle exemptions apply "only as far as the duty requires" to *all* the permissions. In the print, "ተግባሩን ለመፈፀም በሚያስፈልገው መጠን" sits inside the last (turning) bullet. The single closing "ይፈቀድለታል" may extend it to every item, so our reading is reasonable, but it is a generalisation. My questions only test "while on duty", which is clearly printed.

### Tooling problem found (affects every fork)

The importer failed on `questions/1.2.1.yaml` with `YAML: Range [1024, 1024 + 1) out of bounds for length 1024`. The cause is that the 📖 emoji in an explanation is stored as two UTF-16 characters, and that pair fell exactly across SnakeYAML's 1024-character read buffer (UTF-16 position 10239). It is a SnakeYAML StreamReader bug.

- **My workaround:** my generator pads the file's first comment line until no emoji crosses a boundary. The dry run is now OK.
- **Proper fix:** in the backend `ContentFolderParser`, read each file into a String first and parse that, or drop the emoji from explanations. Any question file can hit this when its length changes.
- **Check:** at 23:47 no other question file had a crossing emoji.

### For the user to look at

- The two [CONFIRM] items above.
- Only nine distractors use values that aren't in the book, and each is clearly wrong by the book:
  - 1.2.2-014's "stop 100 m before the sign"
  - 1.2.4-007 and 1.2.4-008's 60 cm, 80 cm and 1 m
  - 1.2.3-008 and 1.2.3-009's 50, 30, 200 and 20 m
- 1.2.3-009 uses "ለምሳሌ አምቡላንስ" (for example, an ambulance) as an example of an emergency-service vehicle. The book doesn't name an ambulance.

## Fork QE — questions for 1.2.5–1.2.8, 1.3, 1.3.1–1.3.3

| Section | Facts | Testable | [CONFIRM] | [SKIP] | Questions |
|---|---|---|---|---|---|
| 1.2.5 lights | 9 | 8 | 1 | 0 | 12 |
| 1.2.6 distance | 6 | 6 | 0 | 0 | 10 |
| 1.2.7 turning / lanes / reversing | 17 | 11 | 5 | 1 | 20 |
| 1.2.8 axle weights | 7 | 6 | 0 | 1 | 10 |
| 1.3 intro | 2 | 1 | 0 | 1 | 2 |
| 1.3.1 pedestrians | 9 | 9 | 0 | 0 | 13 |
| 1.3.2 animals | 5 | 5 | 0 | 0 | 7 |
| 1.3.3 repairs | 2 | 2 | 0 | 0 | 5 |
| **Total** | **57** | **48** | **6** | **3** | **79** |

All 48 testable facts are covered. 18 of the 79 questions are true/false. Difficulty spread: 36 easy, 35 medium, 8 hard. Files: `facts/<section>.md` and `questions/<section>.yaml` for the eight sections. All are `status: published`.

### [CONFIRM] facts (no questions until the user confirms them)

- **1.2.5-F09:** "other vehicles" must show a steady white light when standing at lighting-up time. The printed sentence is a fragment, and it is unclear which vehicles it means (p.39).
- **1.2.7-F11:** left turn from a one-way into a two-way road, leaving "holding the left edge of the two-way road" (p.41). In right-hand traffic that is the oncoming side.
- **1.2.7-F12:** around a traffic island, follow "only the island's right direction" (p.40). Which side to keep the island on is ambiguous.
- **1.2.7-F13:** a lane change only once it is confirmed *not* dangerous. The print's logic is reversed (review item 3).
- **1.2.7-F15:** the middle lane of a 3- or 5+-lane road is only for turning left, overtaking, or when reserved for your direction (review item 4).
- **1.2.7-F17:** no reversing at junctions or traffic islands. The print says it is permitted (review item 1).

The general reversing rule (1.2.7-F16: only when strictly necessary, with proper care) is the same in the print and our text, so it is tested. The questions never mention junctions or islands.

### Notes on our book text (nothing that needs fixing; two readings the questions depend on)

- **1.3.3:** the print's single sentence reads literally "unless there is no other way, do not repair with your body out in the road and without a reflective sign". Our book text splits it in two: the body stays out of the road unless there is no other way, and a reflective sign is needed even when the repair must be on the road. Questions q-1.3.3-002, -004 and -005 follow our text, so the user should confirm this reading.
- **1.3.1 "behind a stopped vehicle":** the print is garbled ("behind a vehicle coming from one direction"), and the earlier rewrite chose "stopped vehicle". q-1.3.1-009 uses it. It is already listed in the ch01 review as an evident intended rule.
- **1.2.5:** the book's lighting rules (both headlights and both rear lights lit, rear plate lit) give no time of day. The one scenario question (q-1.2.5-006) is set at night, so it is not misleading.

No mismatches in numbers between our book text and the transcription were found for these sections: 30 m, four or more vehicles, 8/8/10 t, 1,300 mm, centre-to-centre measurement.

## Chapter 1 questions, fork QF: 1.4–1.4.5 (licences)

| Section | Facts | Testable | [CONFIRM] | [SKIP] | Questions |
|---|---|---|---|---|---|
| 1.4 | 2 | 1 | 0 | 1 | 2 |
| 1.4.1 | 13 | 12 | 1 | 0 | 19 |
| 1.4.2 | 10 | 7 | 3 | 0 | 9 |
| 1.4.3 | 9 | 9 | 0 | 0 | 13 |
| 1.4.4 | 4 | 4 | 0 | 0 | 5 |
| 1.4.5 | 18 | 16 | 1 | 1 | 26 |
| **Total** | **56** | **49** | **5** | **2** | **74** (12 TRUE_FALSE, 16%) |

`python tools/question-coverage.py --prefix 1.4` reports every section OK: 49/49 testable facts covered, no errors. Every licence category (ሞ, አ, ታ1, ታ2, public transport 1/2, ደ1, ደ2, ደ3, ፈ1, ፈ2) and every offence and penalty row has at least one question. Each money penalty has a direct question, and several have scenario questions too.

### [CONFIRM] facts (no question written)

- **1.4.1-F08:** the public transport code letters ህ1/ህ2 (the print shows ሀ1/ሀ2). Reason: ch01 review item 6. The public transport categories are still asked, but by name only ("የህዝብ ማመላለሻ 1 / 2 ምድብ"), never by the disputed letter.
- **1.4.2-F08, F09, F10:** the minimum grades and ages per licence type (4th grade/18; 8th grade/20 for dry cargo; 8th grade/24 for taxi, fluid cargo and public transport). Reason: ch01 review item 6. No question asks about age or school grade.
- **1.4.5-F17:** the penalty for a 4th serious offence is cut off in the print. Reason: ch01 review item 5. No question or distractor depends on it; for example, the "which repetition brings a suspension" question asks only about simple offences.

[SKIP]: the 1.4 list of subsections, and "record keeping" in the 1.4.5 title (the text gives no rule).

### Errors found in our book text, compared with the transcription

None. The 1.4–1.4.5 text matches `materials/transcribed/1.3 and 1.4.md` for every number, category and penalty. The only differences are ones already logged: the normalised codes, ህ1/ህ2, the split 4,500/7,500 row, and the omitted 4th serious offence.

### Notes for the user

- **ደ3 has no app licence category.** 1.4.1 lists a dry cargo category ደ3 (any dry cargo vehicle with a trailer, or a low-bed), and questions cover it. But `licence-categories.yaml` has only DRY1 and DRY2, with no DRY3. If ደ3 is an official category, it may need adding there. This is outside my scope.
- **Close distinctions are tested on purpose,** because learners mix them up:
  - not carrying the licence (100) vs not renewing (200) vs having no licence (5,000)
  - suspension at the 4th simple offence vs revocation at the 5th
  - ደ2 (no trailer) vs ደ3 (trailer or low-bed)
  - ፈ1 (≤ 18,000 L, no trailer) vs ፈ2
- **Two cross-section questions:** q-1.4.5-009 (an automobile licence holder caught driving a 20,000 kg truck) and q-1.4.5-007 (an expired, unrenewed licence) need the reader to combine the 1.4.1 categories with the 1.4.5 penalties. q-1.4.5-009 lists both sections.

