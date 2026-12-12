# Chapter 7 questions: review list
**230 questions** for chapter 7, liquid cargo (`zey-drive-content/questions/7.*.yaml`, 21 files), 40 of them true/false. Written on 2026-12-12 by agent(s) QQ, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/7.*.md` hold **184 testable facts**, and every one has at least one question.
- **22 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 7. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - The fuel temperatures in 7.1.2 (p.163) and 7.5.2 (p.171), which contradict each other.
   - The rear brake "better than the front" (7.5.4).
   - The static-electricity wording (7.5.3), and "changing a tyre creates static electricity".
   - The fire-on-the-road reading, and the tyre-burst fire sentence (7.5.4).
   - **The whole 7.2.2 tank-capacity list** (all six rows, because of the ditto marks and "ግማሽ ተሳቢ"), the standards-authority sentence, and "should know the capacity". Once confirmed, 6–8 number questions can be added.
   - 7.2.3: open only one valve.
2. **The 7.3 colour code is tested 13 ways:** red = benzine, light blue = kerosene (white gas), grey = diesel.
3. **Tested, please check:**
   - 7.2.3: "tank must be empty", printed twice and merged.
   - 7.2.5: "open only one lid" (one when loading, one when unloading).
   - Unloading step 5: "open the valve connecting the compartments", which reads oddly in print.
4. **Wrong options not in the book:** the colours yellow, white and black (7.3), miles as a unit (7.4), and the gloss "ሚኒሞ (በዝቅተኛ ዙር)" in a 7.5.4 option.

Full per-agent notes follow.

## Chapter 7 questions: agent QQ (7.1–7.6.2)

Files: `zey-drive-content/facts/7.*.md` (22) and `zey-drive-content/questions/7.*.yaml` (21; 7.6 has only [SKIP] facts, so it has no question file).
Checks: `validate-questions.js` gives 21 files, 230 questions, 0 errors, 0 warnings. `question-coverage.py --prefix 7.` shows every section OK: 184/184 testable facts covered.
Mix: 190 SINGLE_CHOICE, 40 TRUE_FALSE (17%). Difficulty 1/2/3 = 99/113/18 (43/49/8%). Topic: `liquid-cargo`. No media (the chapter has no figures).

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 7.1 | 3 | 2 | 0 | 1 | 3 |
| 7.1.1 | 5 | 5 | 0 | 0 | 6 |
| 7.1.2 | 23 | 20 | 3 | 0 | 24 |
| 7.1.3 | 5 | 5 | 0 | 0 | 8 |
| 7.2 | 2 | 1 | 0 | 1 | 2 |
| 7.2.1 | 11 | 11 | 0 | 0 | 10 |
| 7.2.2 | 11 | 3 | 8 | 0 | 5 |
| 7.2.3 | 17 | 15 | 2 | 0 | 19 |
| 7.2.4 | 17 | 16 | 0 | 1 | 21 |
| 7.2.5 | 29 | 29 | 0 | 0 | 34 |
| 7.2.6 | 6 | 6 | 0 | 0 | 6 |
| 7.3 | 5 | 5 | 0 | 0 | 13 |
| 7.4 | 10 | 10 | 0 | 0 | 11 |
| 7.5 | 2 | 1 | 0 | 1 | 2 |
| 7.5.1 | 6 | 6 | 0 | 0 | 8 |
| 7.5.2 | 6 | 3 | 3 | 0 | 4 |
| 7.5.3 | 7 | 5 | 2 | 0 | 6 |
| 7.5.4 | 19 | 17 | 2 | 0 | 20 |
| 7.5.5 | 13 | 11 | 2 | 0 | 12 |
| 7.6 | 2 | 0 | 0 | 2 | 0 |
| 7.6.1 | 8 | 8 | 0 | 0 | 10 |
| 7.6.2 | 5 | 5 | 0 | 0 | 6 |
| **total** | **212** | **184** | **22** | **6** | **230** |

### [CONFIRM] facts (no questions)

- **7.1.2 F12, F13**: petrol catches fire below 21 °C; diesel at 38–66 °C. Review item 1 (these disagree with p.171).
- **7.1.2 F22**: harm-list bullet "if breathed in, harms the breathing organs". Review item 4. (The p.164 prose "breathed in or swallowed → serious health danger" is tested as F17. It is printed clearly.)
- **7.2.2 F04**: the standards authority (የደረጃ መደብ መስሪያ ቤት) sets the tank's capacity. Fork S table row p.166, "kept as printed in meaning".
- **7.2.2 F05**: drivers should know the capacity and how to measure it. Review item 5 (print says "may").
- **7.2.2 F06–F11**: the whole capacity list (2-axle 13,000; 3-axle 18,000; 2-axle + full trailer 20,000; 3-axle + full trailer 25,000; 2-axle + semi-trailer 30,000; 3-axle + semi-trailer 45,000 L). Review item 5. This goes further than "ditto readings only". 18,000 and 25,000 are the ditto lines. 13,000 is named in item 5 for its "." reading, and 20,000 uses the same "." reading. 30,000 and 45,000 rely on "ግማሽ ተሳቢ", which is kept as printed. **If the user confirms the list, add about 6–8 number questions.**
- **7.2.3 F05**: release the extinguisher from its holder. Review item 7 ("ፊርሞ").
- **7.2.3 F12**: open only one of the tank valves. Fork S row p.166–167, "kept as printed" (the print does not say when).
- **7.5.2 F04–F06**: vapour temperatures: white gas 40 °C, diesel 55 °C, benzine 40 °C. Review item 1.
- **7.5.3 F05**: changing a tyre creates static electricity. Fork T row p.172, "kept … as printed".
- **7.5.3 F07**: the charge grows across a gap and sparks, igniting vapour. Review item 3.
- **7.5.4 F02**: a tyre burst causes friction heat or fire. Fork T notes, "tyre-fire sentence kept as printed".
- **7.5.4 F08**: the rear foot brake should be better than the front. Review item 2.
- **7.5.5 F11**: check visibility and communication devices. Review item 7 ("የትእይንት").
- **7.5.5 F13**: on a road where fire has broken out, move the fuel vehicle away. Review item 6.

[SKIP]: the sub-section lists in 7.1, 7.2 and 7.5, our own intro and list in 7.6, and our own intro in 7.2.4.

### Our book text vs the transcription

I found no errors of fact. One small wording drift:
- **7.6.2, last bullet**: the print says "የነዳጅ ውጤቶችን **በአግባቡ** ማስቀመጥ" (store properly). `book/ch07/7.6.2.md` says "**በጥንቃቄ** ማስቀመጥ" (store carefully). The question q-7.6.2-006 follows our text ("በጥንቃቄ").

### Please look at

1. **The 7.2.3 merged "tank empty" bullet (review item 7) is tested** (7.2.3 F03, q-7.2.3-003). The print says it plainly, twice. Only the merge is flagged, not the fact. Make it [CONFIRM] if you disagree.
2. **"Open only one lid" is tested in 7.2.5** (loading step 7, unloading step 8: F08, F20), while the similar 7.2.3 bullet is [CONFIRM]. The 7.2.5 lines are not flagged in the review.
3. **Unloading step 5, "open the valve connecting the tank compartments" (7.2.5 F17), is tested as printed.** It reads oddly but is not flagged.
4. **7.2.5 order questions** ("which step comes next", "first", "last") rely on the printed order of both lists. The review says the lists are kept in full and in order.
5. **Distractors not from the book**:
   - 7.3 colour questions use ቢጫ, ነጭ and ጥቁር as wrong colours. ነጭ is chosen because kerosene is called "white gas"; ጥቁር because of "black diesel". They also use የነዳጅ ዘይት as a wrong fuel (it is in 7.1.2 but has no colour code).
   - 7.4 uses "በማይል" as a wrong unit.
   - Most other wrong options are generic and clearly wrong (colour of tyres, market price, and so on).
6. **Glosses I added in options**:
   - "ሚኒሞ (በዝቅተኛ ዙር)" in q-7.5.4 (F18).
   - "ፍሪሲዮን (ክላች)" and "ጎሚኒ (የማሸጊያ ላስቲክ)" are the book's own glosses.
7. **7.3 colour code**: tested 13 ways: purpose, labels, each colour→fuel, each fuel→colour, one full-mapping question, and two TRUE_FALSE.


