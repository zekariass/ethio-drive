# Chapter 4 questions: review list
**189 questions** for chapter 4, workplace safety and accident response (`zey-drive-content/questions/4.*.yaml`, 12 files), 28 of them true/false. Written on 2026-12-12 by agent(s) QN, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/4.*.md` hold **140 testable facts**, and every one has at least one question.
- **16 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 4. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - The poison-burn definition (the salt example, 4.1.1).
   - The boarding rule: nobody gets on or off once the vehicle is moving (4.2.4).
   - The split checklist on p.137 (4.2.4-F21–F29): only the grouping is in doubt, so these are easy to add once confirmed.
   - The curled-edge words on p.138 (4.2.5): "spreads in various ways", "enough knowledge of the disease", and the two alcohol points. 4.2.5 currently tests only the three prevention principles and the driver's responsibility.
   - The coat's purpose (4.2.1).
2. **Our book text, corrected while writing:**
   - 4.2.6: "መታፈን" (suffocation) became "መተፋፈን (መጨናነቅ)" (crowding), as printed.
   - 4.2.4: cleanliness is for passengers' comfort only, as printed; we had added "and safety".
3. **Not changed:** 4.2.2's chock "so it doesn't slip backwards" adds "backwards". 4.1.2's "it is the driver's responsibility" framing is ours.
4. **HIV wrong options (4.2.5):** "testing" as a made-up fourth principle, "regular check-up" and "taking medicine without a prescription". All are plainly wrong, but please check they read respectfully.
5. **Scenarios that apply a rule to a concrete case:**
   - exhaust pipe → dry burn
   - hot grease → wet burn
   - petrol jerrycan → dangerous goods
   - oil spill → passengers falling
   - landslide or leaking brake pipe → must be reported

Full per-agent notes follow.

## Chapter 4 questions: review fragment (agent QN)

Files: `zey-drive-content/facts/4.1*.md`, `facts/4.2*.md` (13 checklists) and `questions/4.1*.yaml`, `questions/4.2.1–4.2.7.yaml` (12 files; 4.2 has no testable facts and so no question file). Topic for all: `safety`. All questions are `published`.

Checks: `node tools/validate-questions.js 4.1 … 4.2.7` → 12 files, 189 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 4. --list` → every 4.x section is OK, with 140/140 testable facts covered.

Mix: 161 SINGLE_CHOICE and 28 TRUE_FALSE (14.8%). Difficulty 1/2/3 = 87/84/18 (46/44/10%).

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 4.1 | 2 | 1 | 0 | 1 | 2 |
| 4.1.1 | 25 | 23 | 1 | 1 | 27 |
| 4.1.2 | 22 | 22 | 0 | 0 | 24 |
| 4.1.3 | 10 | 10 | 0 | 0 | 15 |
| 4.1.4 | 8 | 8 | 0 | 0 | 12 |
| 4.2 | 2 | 0 | 0 | 2 | 0 |
| 4.2.1 | 12 | 11 | 1 | 0 | 18 |
| 4.2.2 | 10 | 10 | 0 | 0 | 14 |
| 4.2.3 | 6 | 6 | 0 | 0 | 11 |
| 4.2.4 | 29 | 19 | 10 | 0 | 25 |
| 4.2.5 | 8 | 4 | 4 | 0 | 7 |
| 4.2.6 | 21 | 21 | 0 | 0 | 26 |
| 4.2.7 | 5 | 5 | 0 | 0 | 8 |
| **total** | **160** | **140** | **16** | **4** | **189** |

### [CONFIRM] facts (no questions until confirmed)

- **4.1.1-F21**: Poison burn = "acids and other corrosive substances". Review item 1: the printed salt example was dropped. The burn *names* (dry/wet/poison/chemical) are still tested. "የመርዝ ቃጠሎ" appears only as a wrong option where the cause is clearly fire, hot metal or hot liquid. No question asks a chemical-vs-poison distinction.
- **4.2.1-F07**: The coat's main purpose is to keep clothes clean and give work comfort. The review notes say "ካፖርት's purpose is kept as printed". It reads oddly next to "worn in rain/cold" (F06, which is tested).
- **4.2.4-F11**: Nobody gets on or off once the vehicle is moving (review item 2, garbled print).
- **4.2.4-F21…F29**: These are the 3-item work-environment assessment list plus the 6-item "driver should regularly check" list (competence, warning devices, seat belts, guards, hand brake, lighting). Review item 3 split these lists. The item wording is clear; only the grouping is in question. Once confirmed, these nine are easy to add.
- **4.2.5-F01, F02, F07, F08**: These depend on review item 4, the curled-edge readings and መንገደኛ→መንገዶች. F01 is "HIV spreads in various ways". F02 is "get enough knowledge of the disease". F07 is "alcohol and stimulants contribute greatly to spread". F08 is "alcohol reduces the ability to think, so the chance of unprotected sex rises". So 4.2.5 currently tests only the three prevention principles (abstain / be faithful / condom) and the driver's responsibility. The wording is neutral and factual. The 4.2.5 questions do not test the "ሁል ጊዜ⟦?⟧" reading; our text does not use it.

SKIPs: these are the subsection lists in 4.1 and 4.2, the 4.2 intro sentence (our own, review item 5), and the 4.1.1 framing sentence (also our own, not in the print). The 4.1 definition is printed text (p.130), so it is tested.

### Our book text vs transcription (report only, not fixed)

1. **4.2.6 §3**: our "መታፈን" (suffocation) versus print "መተፋፈን" (being crowded/squeezed together). The meaning shifts slightly. The questions do not depend on this word; it appears only in an explanation as part of the list.
2. **4.2.4 "የተሽከርካሪ ንጽህና አጠባበቅ"**: ours says "ምቾትና ደህንነት"; the print says only "ምቾት" (comfort). This is a minor addition. Questions test the cleanliness→falls link, which is printed.
3. **4.2.2 ታኮ**: ours adds "ወደ ኋላ" (slip *backwards*); the print says only "እንዳይንሸራተት". This is harmless, and questions avoid relying on the direction.
4. **4.1.2 intro**: ours adds "knowing these, reducing risk and helping after an accident is the driver's responsibility". The print only lists the conditions. Not tested beyond the printed "conditions put strain on work and expose to accidents".
5. **4.1.1 intro sentence**: this is ours (no print text). It was marked [SKIP].

### Please look at

- **Distractors not taken from the book**: To get four options, some wrong answers are everyday items that are plainly wrong. Examples: "የተሳፋሪዎቹ የትውልድ ቦታ" (4.1.3 NOT question), "የሌሎች ተሽከርካሪዎች የቀለም ዓይነት" (4.2.7), "መመርመር" as a fake fourth HIV principle (4.2.5-006), and "በየጊዜው የህክምና ምርመራ ማድረግ" / "መድሃኒትን ያለ ሀኪም ትዕዛዝ መውሰድ" as wrong meanings of መታቀብ/መጠቀም. Testing is not wrong advice; it is simply not one of the book's three principles. If that feels risky, swap "መመርመር" for another word.
- **Scenario inferences** (difficulty 3): These apply a book rule to a concrete case:
  - an exhaust pipe = hot metal → dry burn
  - hot grease → wet burn
  - a fuel spill into a river → environmental damage
  - a petrol jerrycan → dangerous goods
  - an oil spill on the bus floor → cleanliness/falls
  - a landslide → report in time
  - a leaking brake pipe → record and report
- **4.1.1 "salt"**: once item 1 is settled, add 1–2 questions on F21.


