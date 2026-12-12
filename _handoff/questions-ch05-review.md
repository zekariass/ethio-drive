# Chapter 5 questions: review list
**167 questions** for chapter 5, trip information and planning (`zey-drive-content/questions/5.*.yaml`, 24 files), 23 of them true/false. Written on 2026-12-12 by agent(s) QO, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/5.*.md` hold **157 testable facts**, and every one has at least one question.
- **7 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 5. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - The insurance half of the bank/insurance sentence (5.2).
   - "Slippery" as a road grade (5.3.1).
   - The "ዘላቂ (አስተማማኝ)" gloss (5.8.2).
   - The uncertain "አማራጭ" (5.8.3) and "የመናፈሻና የመቆሚያ ቦታዎች" (5.8.3).
   - The 5.10 title, and the p.151 report sentence (5.11).
2. **The bank half is tested** (q-5.2-012: banks are for receiving and sending money). It is clear in print. Should it be held too?
3. **The report-form fields are tested:** 15 fields in 5.4.3 plus the 5.5 table rows. Review item 6 was read as a layout change only.
4. **Our book text, corrected:** 5.5 no longer says the information is kept "before and during the trip", which the print doesn't say.
5. **Wrong options not in the book:** cinemas, "snowy", salary, tourist attractions and roadside trees. They are plainly wrong.

Full per-agent notes follow.

## Chapter 5 questions: agent QO review fragment

Files: `zey-drive-content/facts/5.*.md` (24) and `zey-drive-content/questions/5.*.yaml` (24). Topic `planning` throughout. No media (chapter 5 has no figures).

Checks: `node tools/validate-questions.js <24 sections>` → 24 files, 167 questions, 0 errors, 0 warnings. `python -I tools/question-coverage.py --prefix 5. --list` → every section OK; 157 testable facts, 157 covered, 7 [CONFIRM], 3 [SKIP].

Spread: difficulty 1/2/3 = 74/76/17 (44/46/10 %). Types: 144 SINGLE_CHOICE, 23 TRUE_FALSE (14 %).

### Per section

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 5.0 | 4 | 4 | 0 | 0 | 6 |
| 5.1 | 7 | 7 | 0 | 0 | 8 |
| 5.2 | 15 | 14 | 1 | 0 | 18 |
| 5.3 | 3 | 3 | 0 | 0 | 5 |
| 5.3.1 | 5 | 4 | 1 | 0 | 5 |
| 5.3.2 | 6 | 6 | 0 | 0 | 6 |
| 5.3.3 | 9 | 9 | 0 | 0 | 11 |
| 5.4 | 3 | 2 | 0 | 1 | 3 |
| 5.4.1 | 5 | 5 | 0 | 0 | 6 |
| 5.4.2 | 8 | 8 | 0 | 0 | 7 |
| 5.4.3 | 21 | 21 | 0 | 0 | 14 |
| 5.5 | 7 | 7 | 0 | 0 | 10 |
| 5.6 | 4 | 3 | 0 | 1 | 4 |
| 5.6.1 | 4 | 4 | 0 | 0 | 5 |
| 5.6.2 | 7 | 7 | 0 | 0 | 6 |
| 5.7 | 9 | 9 | 0 | 0 | 8 |
| 5.8 | 5 | 4 | 0 | 1 | 5 |
| 5.8.1 | 4 | 4 | 0 | 0 | 4 |
| 5.8.2 | 7 | 6 | 1 | 0 | 6 |
| 5.8.3 | 8 | 6 | 2 | 0 | 7 |
| 5.9 | 5 | 5 | 0 | 0 | 5 |
| 5.10 | 8 | 7 | 1 | 0 | 6 |
| 5.11 | 5 | 4 | 1 | 0 | 5 |
| 5.12 | 8 | 8 | 0 | 0 | 7 |
| **total** | **167** | **157** | **7** | **3** | **167** |

The [SKIP] facts are the sub-section lists in 5.4, 5.6 and 5.8. Each of these sections also has real text, and that text is tested.

5.4.3: the 15 report-form fields are one fact each (F07–F21). Most are tested in groups: "which is NOT a field on the form" questions where three real fields are the wrong options, plus two scenario questions (a defective part, a reason for delay).

### [CONFIRM] facts (no question until confirmed)

| fact | what | reason |
|---|---|---|
| 5.2-F11 | Insurance: tell the insurer at once after an accident, so check before the trip that the insurer's service is available along the route | Review "Please confirm first" item 1 (the printed sentence is garbled) |
| 5.3.1-F02 | "Slippery" (አንሸራታች) listed as a road grade | Review item 7 (kept as printed; it is a surface condition, not a road type). q-5.3.1-001 tests only asphalt and gravel, and "slippery" appears in no option. |
| 5.8.2-F05 | Alternative route: get information that the road is "ዘላቂ (አስተማማኝ)" | Fork P notes: "check that the added gloss is acceptable". No option uses ዘላቂ. |
| 5.8.3-F01 | A route is convenient "not only for the infrastructure **options** it offers" | Review item 5 (the word "አማራጭ" is an uncertain reading, cut off at the photo's edge) |
| 5.8.3-F08 | Rest and stopping places (የመናፈሻና የመቆሚያ ቦታዎች) | Review item 4 (it could be one thing: rest-stop areas). No option uses it. |
| 5.10-F01 | Section title "…ሁኔታ ግምገማ" | Review item 2 (the printed title is cut off). The section body (assess the route and vehicle after the trip) is clear in print and is tested. No question quotes the title. |
| 5.11-F05 | The trip-situation report covers road problems including traffic accidents, other events, and how tiring or boring the trip was | Review item 3 (the printed sentence on p.151 has no clear subject) |

### Our book text compared with the transcription

There is no factual mismatch. One small addition:
- **5.5, second paragraph**: our text says "ከጉዞ በፊትና በጉዞ ወቅት አሽከርካሪው የሚይዛቸው መረጃዎች በሚከተለው ናሙና ቅጽ ሊመዘገቡ ይችላሉ". The print (p.147) only introduces the form. It does not say the information is kept "before and during the trip". No question tests this timing. Consider removing the phrase or confirming it.

### Please look at

1. **Bank half of the 5.2 bank/insurance sentence is tested.** q-5.2-012 says banks are for drivers and passengers to receive and send money. In print (p.143), this half of the sentence is clear; only the insurance half is garbled. If the whole sentence should wait for confirmation, mark 5.2-F10 [CONFIRM] and remove q-5.2-012.
2. **Form fields are tested (review item 6).** I read item 6 as a layout change only (all fields kept as printed). The fields in the 5.4.3 trip-report form and in the 5.5 information form are tested: q-5.4.3-008…014 and q-5.5-003…010.
3. **Some wrong options are invented items, not neighbouring facts.** The section lists are short, so some wrong options are things the book does not list at all. Each one is clearly not in the book's list:
   - 5.0-006: first-aid box
   - 5.2-004: cinemas
   - 5.3.3-003: "በረዷማ" (snowy), which is not among the five weather types
   - 5.4.3-008…011: driver's education level, vehicle colour, monthly salary, tourist attractions
   - 5.5-004: salary and work experience
   - 5.6.2-004: kinds of roadside trees
   - 5.12-004: passengers' birthplace
4. **The reading that 5.3.1-001 depends on.** It asks which road type is named together with asphalt. The answer is ኮረኮንች, and the wrong options are weather words (ጭጋጋማ, ዝናባማ, ነፋሻማ).
5. **«» quotes.** Stems that quote a term or form part use «», as in chapter 1 (5.3.3-001, 5.4-001, 5.5-005/007/009, 5.11-001).


