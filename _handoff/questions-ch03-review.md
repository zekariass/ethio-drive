# Chapter 3 questions: review list
**1085 questions** for chapter 3, vehicle technology (`zey-drive-content/questions/3.*.yaml`, 33 files), 125 of them true/false. Written on 2026-12-12 by agent(s) QI, QJ, QK, QL, QM, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/3.*.md` hold **853 testable facts**, and every one has at least one question.
- **34 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 3. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - Battery connect/disconnect order: 3.1.1.1, and the battery-clamp steps in 3.5.13. Confirm it, and 1–2 good exam questions can be added.
   - Battery electrolyte 65/35. Spring types under shock absorbers. "Fit the better tyre on the front" (3.1.5). "Replace worn front tyres" (3.5.13).
   - Heat makes parts "expand, stick, melt" (3.1.1.1, p.64).
   - Steering gearbox: our "ቀጥታ እንቅስቃሴ" vs the print's "ቀጥታ ዙር" (3.2.1); the belt definition (scan gap p.82).
   - Brake-chamber nickname ሰሬቶ/ሰፌቶ. Air-brake diagram part 5 ("ፎር-ዌይ ቫልቭ"). The exhaust-valve location (scan gap p.86).
   - Trailer definitions (3.3.2/3.3.3) and semi-trailer wheel counts (scan gap p.88).
   - BLOWAF acronym. "Keep the fuel tank at least half full" (3.5.4); once confirmed, add 2 questions.
   - Clean the vehicle "before maintenance and after a trip" (3.5.12): the print literally says "get maintenance service".
   - 3.5.13 procedures: brake bleeding (fluid reservoir and reuse), the faded p.104/110/112/115 lines, clutch bleeding step 3, and the 3,000–5,000 mile rotation interval.
   - 3.6.1: how many kinds of manuals there are (page 128 is missing).
2. **Our book text, corrected while writing:**
   - 3.1.1.1: the air filter now has its own heading, as printed; it had been listed as a diesel-only part.
   - 3.1.3: the trip-meter purpose now matches the print, and the added "(ግሎው ፕለግ)" is removed.
   - 3.5.12: our own "minor repair starts with cleaning" claim is removed.
   - 3.5.13: the dynamo belt is replaced when "badly stretched" (print: በጣም የሰፋ). Our text had said "very loose", which contradicted the tighten rule.
3. **Not changed, please check:**
   - 3.1.1: the camshaft is listed in the cylinder block, as printed (q-3.1.1-015).
   - 3.2.2: "ተጣማጅ ሽቦ" vs the print's "ጥምዝ ሽቦ" (not tested).
   - 3.4: the seat slides "forward" is our addition (q-3.4-004).
   - 3.5.9: the steering wording "አለመላላታቸው/አለመክበዱ" for the print's "አለመስፋታቸውን/አለመጠንከሩን".
   - "ሬዱታ" (3.1.2) vs "ሪዱታ" (3.5.10): the same part spelled two ways, both as printed.
4. **Questions that depend on review-list corrections:**
   - the garbled ignition-key paragraph (q-3.1.1.1-076–078)
   - "don't add cold water to a hot engine" (q-3.1.1.1-103–105)
   - "አለመንዝ" read as "must not drive" (low brake fluid, oil check)
   - the side lights on p.74 (q-3.1.3-012/013)
5. **Air-brake diagram:** 12 questions use `figures/3.2/01.png`. Recheck q-3.2.2-024, -026, -028 and -030 if the image is redrawn.
6. **Topics:** steering and the clutch/accelerator care rules sit under the brakes topic, and 3.4's comfort parts under power train (from the mapping). Do you want different topics?
7. **Wrong options not taken from the book:** a few are made up but plainly wrong, such as "fill the battery with engine oil" or "the engine under the passengers' seats". The per-agent notes list them.

Full per-agent notes follow.

## Chapter 3 questions, agent QI: 3.1, 3.1.1, 3.1.1.1

Files: `zey-drive-content/facts/3.1.md`, `facts/3.1.1.md`, `facts/3.1.1.1.md`, `questions/3.1.yaml`, `questions/3.1.1.yaml`, `questions/3.1.1.1.yaml`.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 3.1 | 7 | 7 | 0 | 0 | 9 |
| 3.1.1 | 11 | 11 | 0 | 0 | 18 |
| 3.1.1.1 | 95 | 93 | 2 | 0 | 125 |
| **total** | 113 | 111 | 2 | 0 | **152** |

- Difficulty (all 152): 66 at level 1, 66 at level 2, 20 at level 3 (43/43/13 %). TRUE_FALSE: 23 (15 %).
- Figures used as question images: 3.1/01 (q-3.1.1-007), 3.1/02 (q-3.1.1.1-014), 3.1/03 (-042), 3.1/04 (-059), 3.1/05 (-069). Placeholders 3.1/06 and 3.1/07 are not used.
- `validate-questions.js 3.1 3.1.1 3.1.1.1`: 0 errors, 0 warnings. `question-coverage.py --prefix 3. --list`: all three sections OK, no ERROR lines.

### [CONFIRM] facts (no questions)

- **3.1.1.1-F29**: heat can make engine parts expand, stick and melt. Reason: review list Fork I, row p.64. The print repeats "የመቅለጥ", and the row says to "Check that nothing was lost" (a fourth word, such as cracking, may be missing). The general fact (cooling parts lower engine heat and help the engine last longer) is tested separately as F28/F30.
- **3.1.1.1-F89**: battery: connect + first, then −; disconnect − first, then +. Reason: "Please confirm first" item 1, and the transcriber notes say "Check before writing questions". Once you confirm it, write 1–2 questions on it. It is a good exam fact.

### Our book text compared with the transcription (report only, nothing changed)

1. **3.1.1.1, diesel fuel list**: the intro sentence "ከላይ ከተገለጹት የጋራ ክፍሎች በተጨማሪ የሚከተሉት ይገኙበታል" puts **የአየር ማጣሪያ** in the list of diesel-only parts. In the print the air filter is a general engine part ("በሞተር ላይ የተለያዩ የአየር ማጣሪያ አይነቶች…"), under its own heading. Our wording of the item itself is neutral, but its place implies "diesel only". Consider moving it out of the diesel list. No question says it is diesel-only.
2. **3.1.1, cylinder block**: our text matches the print (camshaft listed in the block). Many modern engines (overhead cam) have the camshaft in the head. q-3.1.1-015 says the camshaft is in the block, together with the piston, connecting rod and crankshaft. No question uses the camshaft as a wrong option for the head.
3. **3.1**: our text gives a short description of each of the five main parts. The print at 3.1 lists only the names; the descriptions are summaries of 3.1.1–3.1.5. They match those sections, and q-3.1-004…008 test them.
4. No other differences found. Fuel, cooling, lubrication, ignition and all care lists match the print item by item, apart from the corrections already in the review list.

### Please look at

- **Questions that depend on review-list corrections** (corrections whose meaning is evident, not flagged "Check"):
  - Ignition-key paragraph (p.67, garbled in print): q-3.1.1.1-076, -077, -078.
  - Cooling care, first bullet (p.69, contradicts itself in print; we teach "do NOT add cold water to a hot engine"): q-3.1.1.1-103, -104, -105 (options), -110 (option), -093 (option).
  - Lubrication care "…አለመንዝ" read as "don't drive without checking the oil level": q-3.1.1.1-114.
- **"ከባድ ማርሽ"** (engine care): the term is not defined in the book. q-3.1.1.1-089 uses it as printed.
- **Fuel pump vs feed pump** (diesel): the book says both the fuel pump and the feed pump bring fuel from the tank to the injection pump. No question puts one as a wrong option for the other's job.
- **q-3.1.1.1-063** ("what does the dipstick NOT show?"; the answer is oil pressure): the right answer comes by exclusion from the book's list (level, thickness/thinness, dirtiness).
- **q-3.1.1.1-014** (figure 3.1/02): the learner must follow the line from the injectors back to the tank. The stem describes the line, so it can be answered without colours or labels.
- **Wrong options that are not book facts** (plausible but plainly wrong; review if you want only book-sourced distractors): engine location "ከተሳፋሪዎች ወንበር ስር / ከጣሪያው ስር" (3.1.1-003); "የኦክስጅንና የናይትሮጅን / የካርቦንና የብረት" (fuel composition, -004); fuel sources "ከመንገድ ዳር በርሜል / ከሌላ ተሽከርካሪ ጋን" (-097); service "ተሽከርካሪው ሲሸጥ ብቻ" (-092); oil "በገበያ ላይ በዝቅተኛ ዋጋ የሚገኝ" (-113); gear choice "በሞተሩ ዘይት ቀለም" etc. (-088); 3.1-009 ("ያለ መንጃ ፈቃድ ለማሽከርከር", etc.).


## Chapter 3 questions, agent QJ: 3.1.2, 3.1.3, 3.1.4, 3.1.5

Files written (only these):
- `zey-drive-content/facts/3.1.2.md`, `3.1.3.md`, `3.1.4.md`, `3.1.5.md`
- `zey-drive-content/questions/3.1.2.yaml`, `3.1.3.yaml`, `3.1.4.yaml`, `3.1.5.yaml`

Checks: `node tools/validate-questions.js 3.1.2 3.1.3 3.1.4 3.1.5` gives 158 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 3. --list` shows all four sections as OK, with no ERROR lines.

Note on section names: the brief called these "chassis and power train, electrical system and battery, suspension, tyres and wheels". In our book the sections are 3.1.2 power train, 3.1.3 electrical parts, 3.1.4 **body (ቦዲ)** and 3.1.5 **chassis (suspension + tyres)**. I worked from the book files.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 3.1.2 የኃይል አስተላላፊ ክፍሎች | 36 | 36 | 0 | 0 | 46 |
| 3.1.3 የኤሌክትሪክ ክፍሎችና ተግባራቸው | 62 | 60 | 1 | 1 | 77 |
| 3.1.4 የተሽከርካሪ አካል (ቦዲ) | 5 | 5 | 0 | 0 | 6 |
| 3.1.5 ቻንሲ | 27 | 23 | 4 | 0 | 29 |
| **total** | 130 | 124 | 5 | 1 | **158** |

- Difficulty: 68 at level 1, 68 at level 2, 22 at level 3 (43/43/14 %).
- TRUE_FALSE: 19 of 158 (12 %).
- Topics: 3.1.2, 3.1.4 and 3.1.5 use `technology.power-train`; 3.1.3 uses `technology.engine`, as in the mapping. No `media:` (3.1/06 and 3.1/07 are placeholders).

### [CONFIRM] facts (no questions)

- **3.1.3-F27**: battery electrolyte 65 % water / 35 % acid. Reason: ch03 confirm item 2 (p.75, kept as printed).
- **3.1.5-F07, F08, F09**: spring types: leaf (flat steel), coil (ጥቅል ሞላ), torsion bar (steel rod). Reason: confirm-first item for this batch. The print (p.79) lists them under the shock absorber; our text moved them to spring types.
- **3.1.5-F18**: "choose the tyre in better condition and fit it on the front". Reason: ch03 confirm item 4 (p.80; the print says "better tyre, *thin* tread").
- The battery connect/disconnect order (p.70) is **not in my sections**. It is in 3.1.1.1 (line 135), so I have no fact for it.

[SKIP]: 3.1.3-F01, the opening sentence that only names the sub-groups. Every group is tested further down.

### Our book text vs the transcription (not fixed; reported)

1. **3.1.3, trip meter** (`book/ch03/3.1.3.md`, the ትሪፕ ሜትር bullet): ours says "…ወደ አንድ ቦታ ሄዶ **የመመለሻውን ርቀት** ለማወቅ…" (to know the *return* distance). The print (p.76) says to know the km travelled going to a place *and coming back*, i.e. for one trip ("አንድ ቦታ ደርሶ ሲመለስ የተጓዘውን ኪሎ ሜትር … ለአንድ ጊዜ የተጓዘውን ርቀት"). Small change of meaning. My questions only test "one trip / reset to zero before the trip", not the "return" wording.
2. **3.1.3, heater indicator** (የማሞቂያ መሳሪያ አመልካች bullet): ours adds "(ግሎው ፕለግ)". That term is not in the print on p.76, and it does not appear anywhere else in ch03. It is correct in substance, but it is an addition. I took it out of my question wording; the questions use "የማሞቂያ መሳሪያው" only.
3. **3.1.3, opening sentence** ("ተሽከርካሪው በኤሌክትሪክ ኃይል የሚሰሩ በርካታ ክፍሎች አሉት…"): not in the print. It is our own lead-in naming the four sub-groups. Harmless; marked [SKIP].

I found no other differences of fact (numbers, rules or lists) in 3.1.2–3.1.5.

### Please look at

- **Side lights (3.1.3-F10, F11)**: tested in q-3.1.3-012 and q-3.1.3-013. They rest on our rewrite of the garbled p.74 paragraph ("evident meaning" in the review list; the transcriber marked it as a meaning problem). The second half (length and height at night) is clear in the print; the junction half is our reading. If you want these held back, set both facts to [CONFIRM] and drop the two questions.
- **Tyre grips the ground (3.1.5-F13)**: q-3.1.5-014 and q-3.1.5-015 use "ቆንጥጦ". The transcription marks the last letter as uncertain (ቆንጥጠ⟦?⟧), but the meaning (grips, creates friction) does not depend on it.
- **Shock absorber**: questions on its job and where it is fitted (q-3.1.5-009/010/011) do not touch the [CONFIRM] spring-type list. The questions avoid the uncertain name "አሞርቲዛተር".
- **Distractors that are not from the book**: most wrong options come from neighbouring parts (regulator, fuse, dynamo, starter, clutch, differential and so on). A few are plain invented foils that are clearly wrong:
  - q-3.1.3-072 "fill with engine oil"
  - q-3.1.3-073 "wrap with thin steel wire"
  - q-3.1.3-074 "replace with wire / a much bigger fuse"
  - q-3.1.3-076 "paint the terminals"
  - q-3.1.5-028 "grease with water / fuel / battery water"
  - q-3.1.4-001 "driver's favourite colour"
- **Numbers**: in q-3.1.3-065 (wait about 10 s before retrying), all the wrong options are shorter waits (immediately, 1 s, 3 s), so a longer wait is never offered as wrong. In q-3.1.3-066 (not more than 30 s on "Start") the wrong options are 10 / 60 / 90 s; 10 s is the book's other starting number.
- **Order question** q-3.1.2-046: clutch → gearbox → propeller shaft → differential → axle, "on a vehicle with a propeller shaft". This is built from F06, F19 and F22. The book gives no single sentence with the whole chain.


## Chapter 3 questions: agent QK (3.2, 3.2.1, 3.2.2, 3.3, 3.3.1–3.3.5, 3.4)

Files written (only these):
- facts: `zey-drive-content/facts/{3.2,3.2.1,3.2.2,3.3,3.3.1,3.3.2,3.3.3,3.3.4,3.3.5,3.4}.md`
- questions: `zey-drive-content/questions/{same}.yaml`

Checks: `node tools/validate-questions.js 3.2 3.2.1 3.2.2 3.3 3.3.1 3.3.2 3.3.3 3.3.4 3.3.5 3.4`: 10 files, 166 questions, **0 errors, 0 warnings**. `python -I tools/question-coverage.py --prefix 3. --list`: all ten sections **OK**, no ERROR/WARN lines for these files.

### Counts

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 3.2 | 3 | 2 | 0 | 1 | 4 |
| 3.2.1 | 17 | 15 | 2 | 0 | 21 |
| 3.2.2 | 75 | 71 | 4 | 0 | 85 |
| 3.3 | 3 | 2 | 0 | 1 | 4 |
| 3.3.1 | 3 | 3 | 0 | 0 | 4 |
| 3.3.2 | 6 | 5 | 1 | 0 | 7 |
| 3.3.3 | 9 | 7 | 2 | 0 | 10 |
| 3.3.4 | 6 | 6 | 0 | 0 | 8 |
| 3.3.5 | 7 | 7 | 0 | 0 | 9 |
| 3.4 | 11 | 11 | 0 | 0 | 14 |
| **total** | **140** | **129** | **9** | **2** | **166** |

Difficulty: 73 × 1 (44%), 74 × 2 (45%), 19 × 3 (11%). TRUE_FALSE: 17 (10%). 12 questions use the real air-brake figure `figures/3.2/01.png` (q-3.2.2-023 … -034: "what is part N?" for parts 1–4 and 6–12, plus one matching question).

### [CONFIRM] facts (no questions)

| fact | point | reason |
|---|---|---|
| 3.2.1-F09 | The steering gearbox turns the force into "straight motion" (ወደ ቀጥታ እንቅስቃሴ) | Our text differs from the print (p.81: "ወደ ቀጥታ ዙር", "straight rotation"); not in the review list. The gearbox's other jobs (multiplies force, passes it to the pitman arm) are tested. |
| 3.2.1-F14 | Belt (ቤልት/ቺንጋ) works with the steering pump; on some vehicles pump and engine connect by gears | p.82 scan gap in the belt's definition (review item 9). |
| 3.2.2-F16 | Brake chamber colloquial name ሰሬቶ / ሰፌቶ | Review item 8. Questions call it only "ብሬክ ቻምበር" (no colloquial name in any stem or option). |
| 3.2.2-F21 | Diagram part 5 = ፎር-ዌይ ቫልቭ | Fork J p.84 row: "please confirm the term". Part 5 is not asked and the term is not used as a distractor. |
| 3.2.2-F41 | Air-type engine-brake exhaust valve sits where manifold and pipe meet | p.86 scan gap in this entry (review item 9). The location is still tested via the fully printed mechanical valve (F36) and the air line (F39). |
| 3.2.2-F75 | Damage to bearing (ተሸካሚ) and brake parts affects steering | Fork J p.86 row: unclear phrase "የተሽካሚ የፍሬን ክፍሎች", "please confirm". |
| 3.3.2-F06 | Car trailers are called "light two-wheel trailers" | Review item 6 (print adds "or semi-trailer"). The name is not used in any question. "No brake line, has electric line for lights" (F05) is printed clearly and is tested. |
| 3.3.3-F01 | Semi-trailer load split: front half + some load on the towing vehicle, rest on the trailer's rear wheels | Review item 6 (print says "entirely on the semi-trailer"). Coupling on the vehicle's upper body (F02) is a separate, clear sentence and is tested. |
| 3.3.3-F03 | Semi-trailer may have 2, 4 or 6 wheels | p.88 scan gap: the condition is lost and the letters before "ሁለት" are uncertain. "Wheels only at the rear" (F04) is clear and tested. |

### Our book text vs the transcription (not fixed, report only)

1. **3.2.1, steering gearbox (p.81):** print "ከመሪ ዘንግ የተቀበለዉን አነስተኛ ኃይል አባዝቶ እና **ወደ ቀጥታ ዙር** ለውጦ ለፒትማን አርም ያስተላልፋል"; our text "…አባዝቶ **ወደ ቀጥታ እንቅስቃሴ** ይለውጠውና ለፒትማን አርም ያስተላልፋል". The wording changed and this is not in the review list. Please decide (made [CONFIRM] F09).
2. **3.2.2, engine-brake cable (p.84):** print "**ጥምዝ** ሽቦ" (twisted/coiled wire); our text "**ተጣማጅ** ሽቦ" (connecting/paired wire). Small change in meaning. The question (q-3.2.2-042) tests only what the cable connects, not what kind of wire it is.
3. **3.4, driver's seat (p.89):** print "ከፍና ዝቅ በማድረግ ወይም **ወደኋላ** በማንሸራተት"; our text "…ወይም **ወደ ፊትና ወደ ኋላ** በማንሸራተት". "Forward" was added. It is harmless, and q-3.4-004 uses our wording.
4. **3.2.2, brake chamber list item (p.83):** in the print "(ሰሬቶ)" is attached to "ብሬክ ቻምበር" inside the *foot brake valve* entry. The brake-chamber entry itself has no colloquial name. Our list puts "(ሰሬቶ)" on the brake-chamber entry. This is part of review item 8.

### Readings the questions depend on (in the review list as meaning corrections, not flagged doubtful)

- p.85 garbled "አለመንዝ⟦?⟧" read as "must not drive": 3.2.2-F43 (too little brake fluid; q-050, q-084) and F51 (brake/drum overheating; q-058).
- p.85 "አለ[?]ደባለቅ" read as "do not mix brake fluids": F58 (q-066).
- p.86 steering-pump belt bullet had no verb; "ማረጋገጥ" was added: F73 (q-082).
- p.89 low-bed "በመተርተር⟦?⟧": our text says it "stands on its front landing gear": 3.3.5-F05 (q-006).
- Air-brake image: part 11 has the known blank patch next to it, but its number is readable. q-3.2.2-032 asks about part 11.

### Other things to look at

- **Topic mapping as given:** steering (3.2.1) and the steering, clutch and accelerator care items in 3.2.2 are under `technology.brakes`. The comfort and safety parts (3.4) are under `technology.power-train`. This follows the brief's mapping, but you may want different topics.
- **Distractors not taken from the book** (all clearly wrong by the book, but invented):
  - Invented trailer-type names in q-3.3-003 (መካከለኛ/ከባድ/የአየር/የዘይት/የፊት/የኋላ ተሳቢ).
  - "ተጨማሪ ሞተር / ሁለተኛ መሪ / ተጨማሪ ካምቢዮ" (q-3.3-001).
  - "driver has more than one year's experience" (q-3.3.1-003).
  - "eight or ten wheels" (q-3.3.4-006).
  - "store brake fluid in the same container as steering oil" (q-3.2.2-064).
  - "so the pedal doesn't heat up / save fuel / keep its colour" (q-3.2.2-068).
  - "front bumper" positions (q-3.3.3-001, q-3.3.5-009).
- **Explanations with a short "why" that goes slightly beyond the text** (reasonable inferences):
  - q-3.2.2-015: air builds up only while the engine runs.
  - q-3.2.2-052: a slack pedal may not hold.
  - q-3.2.2-053: without enough air the air brake does not work properly.
  - q-3.2.2-056: switching off the engine cuts the brake's assistance.
  - q-3.3.5-007: great care is needed because it carries heavy loads.
- **Diagram explanations** say where parts sit relative to each other (2 next to 1, 4 below 3, 7 has a lever, 9 has a pedal). These come from the redrawn image, not the legend text. If the image is redrawn, recheck q-3.2.2-024, -026, -028, -030.


## Chapter 3 questions: agent QL (3.5–3.5.12, 3.6, 3.6.1)

Files written: `zey-drive-content/facts/<s>.md` and `zey-drive-content/questions/<s>.yaml` for the 15 sections below. Topic `technology.maintenance` throughout; no media (this part has no real figures).
Checks: `node tools/validate-questions.js …` gives 15 files, 296 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 3. --list` shows all 15 sections `OK`, with no ERROR or WARN lines for these files.

### Counts

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---:|---:|---:|---:|---:|
| 3.5 | 8 | 8 | 0 | 0 | 11 |
| 3.5.1 | 8 | 8 | 0 | 0 | 10 |
| 3.5.2 | 32 | 31 | 1 | 0 | 40 |
| 3.5.3 | 17 | 16 | 1 | 0 | 20 |
| 3.5.4 | 23 | 21 | 2 | 0 | 28 |
| 3.5.5 | 5 | 5 | 0 | 0 | 8 |
| 3.5.6 | 5 | 5 | 0 | 0 | 7 |
| 3.5.7 | 7 | 7 | 0 | 0 | 8 |
| 3.5.8 | 14 | 14 | 0 | 0 | 18 |
| 3.5.9 | 23 | 23 | 0 | 0 | 27 |
| 3.5.10 | 20 | 20 | 0 | 0 | 25 |
| 3.5.11 | 8 | 8 | 0 | 0 | 9 |
| 3.5.12 | 39 | 37 | 1 | 1 | 41 |
| 3.6 | 10 | 10 | 0 | 0 | 11 |
| 3.6.1 | 38 | 34 | 3 | 1 | 33 |
| **total** | **257** | **247** | **8** | **2** | **296** |

Difficulty: 133 at level 1 / 127 at level 2 / 36 at level 3 (45 / 43 / 12 %). TRUE_FALSE: 37 (12.5 %).

### [CONFIRM] facts (no questions written)

| fact | what | reason |
|---|---|---|
| 3.5.2-F20 | The words "ሊቨሎ" (dipstick) and "ጥላን" (drain part) | Fork K: uncertain readings (p.92). The dipstick step is tested using "ዲፕስቲክ" only; no question uses ሊቨሎ. |
| 3.5.3-F04 | Battery terminals "neither over-tight nor loose" | Fork K: the print's wording is unclear (p.93). Questions test only "clean regularly and fasten properly" (F03). |
| 3.5.4-F02 | The acronym ባ.መ.ዘ.ው.ን.ነ. / BLOWAF and its letter-to-word mapping | "Please confirm first" item 7. To be safe, the English letters are left untested as well. The six items (battery, lights, oil, water, air, fuel) are tested by name. |
| 3.5.4-F23 | Keep the fuel tank from falling below half | Fork K: "kept as printed". This is an important rule. Once it is confirmed, 2 questions are worth adding. |
| 3.5.12-F04 | Have the vehicle cleaned "before maintenance and after a trip" | Fork K: "kept as printed". Our text also differs from the print here (see below). |
| 3.6.1-F02 | How many manual types there are, and whether the list is complete | Item 9 / Fork L: page 128 is missing. No question asks "how many types" or "which is not a manual type". |
| 3.6.1-F09 | "ጠቅላላ ነጠላ ክብደት" in the specification manual | Fork L: kept as printed, unclear. |
| 3.6.1-F38 | Paying attention to the "time" when manuals are stored | Fork L: kept as printed, meaning unclear. |

[SKIP]: 3.5.12-F01 (our own intro sentence) and 3.6.1-F01 (lead-in to the list of manual types).

### Our book text vs the transcription (not fixed; for the editor)

1. **3.5.12, "ተሽከርካሪን ማጽዳት" (p.101):** our text says drivers must have the vehicle **cleaned** (እንዲጸዳ) before maintenance and after a trip. The print says the vehicle should **get maintenance service** (የጥገና አገልግሎት እንዲያገኝ) at those times. The review list calls this "kept as printed", but our wording changes the meaning. Marked [CONFIRM].
2. **3.5.12 intro:** "አነስተኛ ጥገና ተሽከርካሪን ከማጽዳት ይጀምራል" is our own claim. The print does not say minor repair *starts* with cleaning; cleaning is just the first item it lists. Marked [SKIP], not tested.
3. **3.5.12, "ያገለገሉ ዘይቶች አወጋገድ ሂደት" (p.103):** the print gives these as unordered bullets. Our book numbers them 1–6, which implies a strict order. No question tests that order.
4. **3.5.9, steering checks (p.98):** the print says "አለመስፋታቸውን" for the joints and "አለመጠንከሩን" for the steering movement. We wrote "አለመላላታቸው" (not loose) and "አለመክበዱ" (not heavy). This is probably what was meant, and the questions use our wording. Please confirm.
5. **3.5.4, air (p.95):** the print says "አብዛኛዎቹ" (most) light and heavy vehicles use air; we wrote "ብዙ" (many). This is minor, and no question depends on it.
6. **Spelling clash between sections:** 3.1.2 has "ሬዱታ" and 3.5.10 has "ሪዱታ" (the print uses ሪዱት/ሪዱታ on p.99). Both refer to the reducer/transfer case. q-3.5.10-004 uses ሪዱታ as 3.5.10 does.

### Please look at

- **Coverage target for 3.5.6:** the blank sample form has about 10 table rows (2 header + 5 empty + 3 footer). If the backoffice counts these as table rows, the target is about 13 and the section's 7 questions would show amber. Consider `targetQuestions` in the front matter of `book/ch03/3.5.6.md`. That is a book file, so I did not change it.
- **Readings the questions depend on:**
  - "ሾክ አብዞርበር": the print's 4th letter is uncertain ("አብዞቨር⟦?⟧"), but the meaning is clear. Used in 3.5.10.
  - "ትራንስፈር ኬዝ (ሪዱታ)" and "አክሰል (ሺሚያስ)" are local names, tested in 3.5.10-004/005.
  - The 3.6.1 "which manual holds X" questions assume the four types on pp.126–127. Missing page 128 could add types, but it would not make any of these answers wrong.
- **Distractors and inferences not taken from the book:**
  - Wrong options come from outside the book only where the book has no neighbouring fact. Examples: traffic police, insurance, number of passengers, fuel price, and "የደህንነት ቀበቶ" (taken from 3.6.1) as the item that is not PPE (3.5.12) and not one of the six check items (3.5.4).
  - Several level-3 scenarios apply the rules beyond the book's exact wording:
    - 3.5.3-020: a headlight is out but the bulb is fine, so check the wire ends and the fuse.
    - 3.5.10-025: gear trouble plus noise points to the power train.
    - 3.5.10-024: a leaking shock absorber is a suspension fault.
    - 3.5.12-039: dirty pedals reduce control.
    - 3.5.11-009: replacing a bulb is minor repair; an oil change at the manual's interval is periodic preventive maintenance.
    - 3.5.5-007: an engine that will not start, with a low oil/water start-lockout system, means check the oil and water first.

  Please review these.
- **Battery terminals:** 3.5.3-004 says "clean regularly and fasten properly" (certain in the print). The over-tight part is [CONFIRM].


## Chapter 3 questions: fragment QM (3.5.13)

Files: `zey-drive-content/facts/3.5.13.md`, `zey-drive-content/questions/3.5.13.yaml` (q-3.5.13-001 … -313).

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 3.5.13 | 253 | 242 | 10 | 1 | 313 |

- Checks: `node tools/validate-questions.js 3.5.13` → 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 3.5.13 --list` → 242/242 covered, status OK, no ERROR lines.
- Types: 284 SINGLE_CHOICE, 29 TRUE_FALSE (9%). Difficulty: 128 / 143 / 42 (41% / 46% / 13%). Topics: technology.maintenance 249, technology.tyres 64 (tyre care, minor tyre repairs, wheel change, inflation, rotation).
- No `media:` used. Rotation diagrams 3.5/01–03 are placeholders, so the rotation patterns are asked in words only (F218–F225), taken from our text's descriptions.
- Key facts have 2–3 questions each: step order (diesel, brake, radiator, oil change, wheel change, water hose, brake service), the 10–15 minutes of idling before an oil change, thermostat, brake testing, tyre pressure and steering pull, and rotation patterns.

### [CONFIRM] facts (no questions)

| Fact | Content | Reason |
|---|---|---|
| F06 | Coil overheating: cool it with a damp cloth, then repair or replace | p.104 first line partly hidden by the scan mark |
| F09 | "Electrical leakage" as a wiring fault | p.104 reading "የመፌስ" uncertain |
| F17 | Battery clamps: disconnect negative first | ch03 "Please confirm first" item 1 (same battery-order rule as 3.1.3). **Not in the coordinator's list; my call** |
| F20 | Battery clamps: refit positive first, then negative (and the note) | Same as F17, item 1 |
| F81 | Air in the hydraulic brake line from a torn line → pedal to the floor, no braking | The cause is on the faded first line of p.110 |
| F85 | Pour bled brake fluid back into the brake-fluid reservoir | Item 3 (print says steering reservoir; reusing bled fluid is doubtful) |
| F101 | Leaking air engine-brake cylinder: remove, have it repaired, or replace | p.112 middle of the line unreadable |
| F133 | Clutch bleeding step 3: loosen the bleed nipple while holding the pedal | p.115 "ማውጫ⟦?⟧" under the scan mark |
| F154 | Replace thin or slightly worn front tyres at once | Item 4 |
| F212 | Rotate every 3000–5000 miles | Item 5 |

[SKIP]: F226, the rotation figure captions (placeholder images).

The questions on the other bleeding steps avoid the flagged steps (F85, F133) and do not use them even as distractors. If F17/F20 are confirmed, the battery-order rule is ready to test.

### Our book text vs the transcription (not fixed; for the editor)

1. **Dynamo belt (3.5.13, battery list, bullet 1):** our text says "ከመጠን በላይ ከላላ → tension it … በጣም የላላ ከሆነ ግን መቀየር". "Too slack" and "very slack" now lead to opposite actions. The print has "በጣም የ**ሰፋ**" for the replace case. Suggest rewording (for example "ከመጠን በላይ የተወጠረ/የሰፋ"). Only the cracked/frayed → replace part is tested.
2. **Brake service step 9:** the print says "ሬጅስትሮ ማድረጊያውን **በመተርተር**" (unclear word). Our text reads it as "loosen it again" ("መልሶ አላልቶ"). q-3.5.13-221 depends on this reading.
3. **Hydraulic clutch pedal rod:** the print says "መጣመም፣ **መስፋት** እና የጥርሱ መበላት". Ours says "ተጣምሞ፣ **ላልቶ** ወይም ጥርሱ ተበልቶ". q-3.5.13-165 uses "መላላት".
4. **Steering bleeding step 4:** "…በዘይት መያዣ⟦?⟧ ቋት በኩል" is an uncertain reading on p.108. Ours says "through the oil reservoir". q-3.5.13-089 depends on this, but the meaning is clear.
5. **Backfiring / contact point:** the print says "የተበላና የላላ ከሆነ ማጥበቅ ወይም መቀየር". Ours splits it into "loose → tighten, worn → replace". q-3.5.13-007 (loose → tighten) depends on that split.
6. **Gearbox oil, "በመያዣ⟦?⟧ ዕቃ"** (p.116, uncertain reading): not tested. The question asks only "through the filler cap".

### For the user to look at

- **Distractors not from the book:** many wrong options are invented but plainly wrong actions, for example "ዓመታዊ ምርመራ", "የመንጃ ፈቃድ ቅጂ", "በፕላስተር መጠቅለል" used for pipes, "በመዶሻ መትቶ ማስገባት" and "የትራፊክ ቅጣት". None of them is true by the book. Where I could, the believable distractors come from neighbouring procedures: the other engine-brake types, the steps from another bleeding procedure, battery-terminal versus starter-terminal remedies, and the tyre-rotation patterns.
- **Option length:** I evened out option lengths in three passes. The correct option is never more than 18% longer than the next option. It is still the single longest option in 121 of 284 questions (43%), but by small margins.
- **Explanations:** a few add a one-line common-sense reason that is not in the book, all of them plain ("chocks stop the vehicle moving", "foam shows escaping air"). Nothing safety-relevant was added beyond the book.
- **Starter vs battery terminals:** loose battery terminals → clean and retighten; loose starter terminals → replace with new. Both are tested separately as the book says. The difference may surprise reviewers.


