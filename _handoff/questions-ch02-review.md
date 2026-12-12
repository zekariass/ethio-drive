# Chapter 2 questions: review list

**243 questions** for chapter 2, driving behaviour (`zey-drive-content/questions/2.*.yaml`, 17 files), 39 of them true/false. Written on 2026-12-12 by two agents (QG: 2.0–2.7, QH: 2.8–2.9), using the same method as chapter 1:
- Fact checklists in `zey-drive-content/facts/2.*.md` hold **177 testable facts**, and every one has at least one question.
- **15 facts are [CONFIRM]** and have no questions until you confirm them.
- Check: `python tools/question-coverage.py --prefix 2. --list` and `node tools/validate-questions.js` (from `zey-drive-content/`).

Answer-option lengths were balanced afterwards (2026-12-12), so the correct answer is not given away by being the longest option. Check with `node tools/option-length-report.js`.

## Please look at first

1. **Held back, no questions written ([CONFIRM]):**
   - 2.2: the "work results" sentence under መነቃቃት.
   - 2.3: the 80–90 % sight figure.
   - 2.6: ደስተኝነትና እርካታ listed under ኃላፊነት, and "personal wants must not hinder…".
   - 2.7: stage two, መመስከር.
   - 2.8.2: the uncertain reading "ተገዢ".
   - 2.8.5.1: alcohol's numbing effect, the beer row of the alcohol table, the 21–26 age study, and the 4-hours-without-rest rule. The last two read correctly; once confirmed, the 4-hour rule deserves 2–3 questions.
   - 2.9: all five WHO / 83 % figures.
2. **Our book text, corrected while writing:**
   - 2.8.4, the medicine rule: our text said a driver may take medicine and drive if it was prescribed **or** they were told it is harmless. The print says prescribed **and** told. Fixed to "and", along with its fact.
   - 2.8.5.1, intro: the list of internal causes left out khat (ጫት), although the section has its own khat heading. Added.
   - Not changed, minor: 2.8.5.1 fatigue says "without enough rest *or* in very tiring conditions", where the print may mean *and*. 2.8.2 dropped the print's "በተቻለ አቅም" (as far as possible); no question depends on it.
3. **Decisions to check:**
   - 2.3-F07, "don't drive where there is not enough light": it is tested (q-2.3-007, -008). Read literally, it could seem to rule out night driving with headlights. Should it be [CONFIRM] instead?
   - 2.3, the Sensation term: questions use "ስሜት (Sensation)", our correction of the print's "መስማት" (review item 5). The order sensation → attention → perception (q-2.3-001) follows the book's listing; the book does not state it outright.
   - 2.4-002 uses the print's own odd definition of road rules as written.
   - 2.8.4: the rewritten list (review item 6) is tested bullet by bullet: q-2.8.4-006, -027 and -028 depend on the split and merged items.
   - 2.5-F06, "not wanting a living thing to be lost through a lack of responsibility": the review flagged only its wording, so it is tested (q-2.5-015), as the same idea is in 2.8.4.
   - Small inferences:
     - q-2.8.4-033: reminding a passenger not to throw litter
     - q-2.8.4-035: at a bus stop, signal and wait until passengers are off
     - q-2.8.3-009 turns on "በመጠኑ" (giving up *some* wants)
4. **Wrong options not taken from the book:** they are clearly wrong, but not from the text:
   - nose, tongue and touch in the senses questions (the book names only eye and ear)
   - engine, roads and fines (2.0)
   - weather and old vehicles (2.4-003)
   - phone, radio and honking in scenarios
   - engine operation (q-2.8-003)
   - HIV, TB and malaria as wrong names for PTSD (q-2.9-008)

Full per-agent notes follow.

## Chapter 2 questions, sections 2.0–2.7 (agent QG)

Files: `zey-drive-content/facts/2.0.md` … `2.7.md`, `zey-drive-content/questions/2.0.yaml` … `2.7.yaml`.
Checks: `node tools/validate-questions.js 2.0 … 2.7` gives 8 files, 121 questions, 0 errors, 0 warnings. `question-coverage.py --prefix 2. --list` shows OK for 2.0–2.7, with no ERROR or WARN lines for these files.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 2.0 | 6 | 5 | 0 | 1 | 10 |
| 2.1 | 11 | 11 | 0 | 0 | 20 |
| 2.2 | 9 | 8 | 1 | 0 | 12 |
| 2.3 | 16 | 15 | 1 | 0 | 23 |
| 2.4 | 7 | 7 | 0 | 0 | 10 |
| 2.5 | 11 | 10 | 1 | 0 | 14 |
| 2.6 | 19 | 17 | 2 | 0 | 22 |
| 2.7 | 6 | 5 | 1 | 0 | 10 |
| **total** | **85** | **78** | **6** | **1** | **121** |

- Question types: 102 SINGLE_CHOICE and 19 TRUE_FALSE (16 %).
- Difficulty: 54 at level 1, 52 at level 2 and 15 at level 3 (45 / 43 / 12 %).
- No media. Chapter 2 has no figures.

### [CONFIRM] facts (no questions written)

| fact | text | reason |
|---|---|---|
| 2.2-F09 | A person with a strong desire for work results treats problems as challenges and works harder | Review list, "kept as printed but unclear": general psychology, not driving-specific |
| 2.3-F04 | 80–90 % of information about the surroundings comes from sight | Review item 5 and "kept as printed": the figure needs checking |
| 2.5-F06 | Cooperation means not wanting a living thing to be lost through a lack of responsibility | Review list, "kept as printed but unclear": the wording is awkward |
| 2.6-F08 | ኃላፊነት (responsibility) encourages happiness and satisfaction (ደስተኝነትና እርካታ) | Review list, "kept as printed but unclear" |
| 2.6-F18 | Personal wants must not hinder correct driving behaviour (print: "…መረበሽ አይኖርባቸውም") | Review list, "kept as printed but unclear" |
| 2.7-F05 | Stage two "መመስከር": the driver testifies against themself | Review list, "kept as printed but unclear": the term is unusual |

- **Review item 4 (2.0).** The unfinished sentence ("ሁለተኛው ደግሞ…") is not in our text, so there is nothing to test or confirm.
- **Fact skipped.** 2.0-F01 is the chapter overview paragraph.

### Errors in our book text compared with the transcription

None found for 2.0–2.7. Our text matches the print in meaning. Every difference is already listed in the ch02 review list: typos, the garbled skill paragraph, the Sensation heading, and the change from second person to a neutral voice. Two places are reworded but keep the meaning:
- **2.3, eye.** The print says the eye is *the* sense with the major role. Ours says it is *one of* the senses with the greatest role. Questions use our wording.
- **2.6, intro.** The print's "የመጀመሪያ ደረጃ የጥንቃቄ ባህሪ … መተግበር ነው" is ours "ጥንቃቄ የተሞላበት አነዳድ መጀመሪያ የሚጠይቀው …". The meaning is the same.

### Please look at

1. **2.3-F07, "refrain from driving where there is not enough light".** This is printed as a plain rule and the review list does not flag it. Questions 2.3-007 and 2.3-008 test it, together with its reason that vision falls. Read literally, it could seem to rule out ordinary night driving with headlights. If you want it softened, mark it [CONFIRM] and I will drop those two questions.
2. **2.3, the term "ስሜት (Sensation)".** Questions 2.3-001, -002, -003, -013 and -016 depend on the corrected label from review item 5 (the print says "መስማት"). Only the 80–90 % figure is treated as [CONFIRM].
3. **2.3-001, order of the stages (ስሜት → ትኩረት → ማስተዋል).** The order is taken from our text's list order and the definitions: sensation is the "first contact", and perception ends in a decision.
4. **2.7, stages.** Because stage two (መመስከር) is [CONFIRM], the stage questions use only stage one (መገንዘብ) and stage three (ማሻሻል). The wrong options are ዝግጁነት and መነቃቃት, terms taken from 2.2. If you confirm መመስከር, stage-two questions can be added.
5. **Inconsistency with QH.** QH's `facts/2.8.4.md` F18 ("a good driver does not want any living thing to be lost through his own lack of responsibility") is marked testable. The same idea in 2.5 (F06) is [CONFIRM] here because the review list flags the 2.5 bullet. One of the two should be changed so they match.
6. **Wrong options that are not from the book.** They are clearly wrong, but not taken from the text:
   - 2.3-004 and 2.3-009 use አፍንጫ, ምላስ and የቆዳ የመዳሰስ ስሜት. The book names only the eye and the ear.
   - 2.0 uses engine, road construction, penalties and fuel use.
   - 2.4-001 and 2.4-003 use fines, narrow roads, weather and old vehicles. 2.4-003 depends on the book's claim that *most* accidents come from rules not being respected.
   - Scenario options in 2.3, 2.5, 2.6 and 2.7 use phone, radio, honking, red lights and following too closely.
7. **2.4-002.** The definition ("rules planted at the roadside, deployed on the road, enacted by the authority") is the print's own odd wording, kept as printed. The question uses it word for word.

## Chapter 2 questions, agent QH: 2.8, 2.8.1–2.8.5, 2.8.5.1, 2.8.5.2, 2.9

Files: `zey-drive-content/facts/<section>.md` and `zey-drive-content/questions/<section>.yaml` for the 9 sections below.
Checks: `node tools/validate-questions.js 2.8 2.8.1 2.8.2 2.8.3 2.8.4 2.8.5 2.8.5.1 2.8.5.2 2.9` → 9 files, 121 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 2. --list` → every QH section shows OK; no ERROR lines.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 2.8 | 2 | 1 | 0 | 1 | 3 |
| 2.8.1 | 2 | 2 | 0 | 0 | 4 |
| 2.8.2 | 4 | 3 | 1 | 0 | 5 |
| 2.8.3 | 7 | 7 | 0 | 0 | 10 |
| 2.8.4 | 35 | 32 | 1 | 2 | 35 |
| 2.8.5 | 3 | 3 | 0 | 0 | 7 |
| 2.8.5.1 | 32 | 29 | 3 | 0 | 32 |
| 2.8.5.2 | 5 | 5 | 0 | 0 | 8 |
| 2.9 | 22 | 16 | 5 | 1 | 17 |
| **total** | **112** | **98** | **10** | **4** | **121** |

Mix: 102 SINGLE_CHOICE and 19 TRUE_FALSE (16 %). Difficulty 1/2/3: 45 % / 40 % / 14 %. Topics: 2.8 → behaviour; 2.8.1–2.8.4 → behaviour.cooperation; 2.8.5, 2.8.5.1, 2.8.5.2, 2.9 → behaviour.accidents. No media (this part has no figures).

### [CONFIRM] facts (no questions)

| fact | statement | reason |
|---|---|---|
| 2.8.2-F01 | The basis of preventing conflict is that road users obey (ተገዢ) the road rules | Uncertain reading "ተገዢ⟦?⟧" (Fork H table, last row). The reading fits the meaning; if you accept it, this fact can get 1–2 questions. |
| 2.8.4-F04 | Do not drive more than four hours without any rest | Fork H table: "Kept as printed". This is a key number: once confirmed it deserves 2–3 questions. |
| 2.8.5.1-F03 | US study: drivers aged 21–26 have the highest share of accidents | Fork H table: "the claim is from the book, not checked" |
| 2.8.5.1-F09 | Alcohol causes accidents through its numbing effect (የማደንዘዝ ተጽዕኖ) | Review item 1 (print "የመደበር ተጽእኖ") |
| 2.8.5.1-F28 | Beer myth: a few glasses of beer are as strong as one glass of whisky or wine | Review item 2 (garbled table row) |
| 2.9-F02 | WHO: more than 1.2 million road deaths | Review item 3 (old figures) |
| 2.9-F03 | WHO: more than 25 million seriously injured | Review item 3 |
| 2.9-F04 | More than 90 % of accidents in low- and middle-income countries | Review item 3 |
| 2.9-F05 | Those countries have only 48 % of the world's vehicles | Review item 3 |
| 2.9-F21 | More than 83 % of accidents come from drivers' behaviour problems | Review item 3 |

[SKIP]: 2.8-F02 (list of sub-sections), 2.8.4-F34 (the six group labels are our own aid, review item 6), 2.8.4-F35 ("there are other similar principles"), 2.9-F07 (our callout that the figures are old).

### Errors in OUR book text vs the transcription (not fixed; please check)

1. **2.8.4, medicine bullet (meaning change).** Our text: "በሐኪም ታዞ **ወይም** በማሽከርከር ችሎታው ላይ ጉዳት እንደማያደርስ ካልተነገረው በስተቀር…" (prescribed OR told it is harmless). Print p.54: "በህክምና ባለሞያ ታዝዞ**ና** በስራቸዉ ላይ ችግር እንደማያደርስ ካልተገለጸላቸው በስተቀር…" (prescribed AND told it is harmless). Ours is looser: a doctor's prescription alone would be enough. Suggest "ታዞና". The only question on it (q-2.8.4-004) tests the case that is true under both readings (no prescription and no advice → do not drive).
2. **2.8.5.1, fatigue paragraph (small).** Our "በቂ እረፍት ሳያደርጉ **ወይም** እጅግ በሚያደክም ሁኔታ" vs print "በቂ እረፍት ሳይወስዱ**ና** እጅግ በሚያደክም (…) ሲያሽከረክሩ". The print can be read as "and"; ours says "or". q-2.8.5.1-031 follows our text ("ወይም"); its correct answer is the only reasonable one under either reading.
3. **2.8.5 vs 2.8.5.1 intros (inconsistent list).** The 2.8.5 intro lists the internal factors as "ዕድሜ፣ ጤና፣ አልኮል፣ ጫትና አደንዛዥ ዕጽ፣ ድካም", but the 2.8.5.1 intro says "ዕድሜ፣ ጤና፣ አልኮልና አደንዛዥ ዕጽ፣ እንዲሁም ድካም", which leaves out khat (ጫት) even though khat has its own heading below. Suggest adding ጫት to the 2.8.5.1 intro.
4. **2.8.2 (nuance).** The print's "በተቻለ አቅም" (as far as possible: understand others' needs) was dropped, and "the basis is …" (መሰረቱ … ነው) replaces "it is possible only when …" (የሚቻለው … ሲሆን ነው). The meaning is close enough; no question depends on it.
5. **2.8 navigation labels vs titles (cosmetic).** In the 2.8 list, the labels for 2.8.3 ("…መገለጫዎች"), 2.8.4 (no "(መመሪያን)") and 2.8.5 ("…ውስጣዊና ውጫዊ መንስኤዎች") are worded a little differently from the section titles.

### Please look at

- **Review item 6 (2.8.4 form and grouping):** I read this as an editorial decision, not a doubtful fact. I tested the content of every bullet, including the two halves of the split item (F27 loves the work, F28 does not infringe others' rights) and the merged trip-plan item (F06). No question uses the group labels. If you want those items held back too, the affected questions are q-2.8.4-006 (F06), q-2.8.4-027 (F26–F29, "which is NOT") and q-2.8.4-028 (F28 scenario); q-2.8.4-034 also uses F06 as a true distractor.
- **Facts close to flagged figures but tested without them:**
  - 2.8.5.1-F04: youthful adventurousness causes accidents (q-2.8.5.1-003; q-2.8.5.1-005 contrasts it with older drivers). No age range is given.
  - 2.9-F06: the WHO says these countries should treat road accidents like HIV, malaria and TB (q-2.9-002). This is a statement, not a figure.
  - 2.9-F22: above all, drivers must change their behaviour (q-2.9-017). The 83 % figure is not given.
- **Distractors not taken from the section:**
  - q-2.8-003: "engine operation" (a chapter 3 topic) is the "not one of these" answer.
  - q-2.9-008: HIV/AIDS, TB and malaria (from the same section) are used as wrong names for the psychological disorder.
  - Several scenarios use everyday wrong actions (music up, window open, coffee, speeding up) as distractors.
- **Questions that draw a small inference from the book:**
  - q-2.8.4-033: the driver reminds a passenger not to throw litter (from "keeps the area and others clean").
  - q-2.8.4-035: a bus stop, where the driver signals and waits until passengers are off (from F07 passenger safety + F23 signalling).
- **Wording that matters:** q-2.8.3-009 (TRUE_FALSE, false) depends on "በመጠኑ" in the definition of መደራደር: some of one's wants, not all of them.
- **2.8 is navigation only.** I made one testable fact from its framing (these topics help develop good driving behaviour) and wrote 3 light questions so the section has its minimum.

