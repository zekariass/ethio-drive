# Chapter 8 questions: review list
**148 questions** for chapter 8, passengers' property and working relations (`zey-drive-content/questions/8.*.yaml`, 12 files), 19 of them true/false. Written on 2026-12-12 by agent(s) QR, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/8.*.md` hold **101 testable facts**, and every one has at least one question.
- **8 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 8. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - "Not overloading" (8.4, p.182).
   - The win–lose conflict style (ፍጹማዊነት), not even used as a wrong option. The other four styles are each tested 2–4 times.
   - The sentences we completed from incomplete print: 8.1.1 (first sentence, explaining and posting rules), 8.2 ("conflict should be solved"), 8.2.2 (main sentence), and 8.3 (receipt closing sentence). The receipt rule and "everyone follows the organisation's rules" are still tested from sentences that are clear in print.
2. **Section titles that don't match their content:** 8.1.2 (luggage text under a travel-time title) and 8.1. The content is tested. If the 8.1.2 text is ever moved, its questions should move with it.
3. **"Whose duty" questions in 8.1.4:** the driver and assistant share some duties, so the overlapping role is left out of the options. Supervisor, ticket seller and dispatch worker serve as wrong options, though the book gives them no duties.
4. **Small text difference:** 8.1.4's first sentence drops the print's "ቅድመ" ("የቁጥጥር ቅድመ ደረጃዎች").

Full per-agent notes follow.

## Chapter 8 questions: agent QR (8.0–8.4)

Files: `zey-drive-content/facts/8.*.md` and `zey-drive-content/questions/8.*.yaml` (12 sections, topic `passenger`, all `status: published`).

Checks: `node tools/validate-questions.js 8.0 … 8.4` reports 12 files, 148 questions, 0 errors and 0 warnings. `python -I tools/question-coverage.py --prefix 8. --list` reports all 12 sections OK, with no ERROR or WARN lines.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 8.0 | 17 | 17 | 0 | 0 | 24 |
| 8.1 | 10 | 9 | 0 | 1 | 14 |
| 8.1.1 | 12 | 9 | 3 | 0 | 11 |
| 8.1.2 | 6 | 6 | 0 | 0 | 9 |
| 8.1.3 | 9 | 9 | 0 | 0 | 12 |
| 8.1.4 | 16 | 16 | 0 | 0 | 20 |
| 8.1.5 | 9 | 9 | 0 | 0 | 12 |
| 8.2 | 13 | 10 | 2 | 1 | 18 |
| 8.2.1 | 1 | 1 | 0 | 0 | 3 |
| 8.2.2 | 3 | 2 | 1 | 0 | 5 |
| 8.3 | 6 | 5 | 1 | 0 | 9 |
| 8.4 | 9 | 8 | 1 | 0 | 11 |
| **total** | **111** | **101** | **8** | **2** | **148** |

19 questions are TRUE_FALSE (13%). Difficulty: 70 at level 1, 64 at level 2, 14 at level 3 (47/43/9%).

### [CONFIRM] facts (no questions)

- **8.4 F08**: not overloading (ከልክ በላይ አለመጫን); the print reads "ከልክ በላይ አለማጨስ". This is ch08 review item 1. No question uses overloading as a correct answer or as a distractor.
- **8.2 F10**: ፍጹማዊነት, the win–lose style (ch08 review item 2). This style does not appear in any question, including as a distractor. The questions on the other four styles use only those four as options.
- **8.2 F03**: "so any conflict *should* be solved convincingly". The print says "can"; the conclusion was completed (review item 3). F01 ("any conflict can be resolved") is tested, because the print states it plainly.
- **8.1.1 F01**: the first sentence, that both server and served act according to the organisation's rules. It was completed (item 3). The same idea is tested through F12 (the final sentence of 8.1.1), which is clear in print.
- **8.1.1 F10**: drivers explain the rules to passengers and post them clearly where everyone can see them. Two printed clauses ran together (item 3).
- **8.1.1 F11**: this prevents argument between the driver, the assistant and passengers. It is the purpose of the completed F10 sentence.
- **8.2.2 F01**: the main sentence about investigating root causes and collecting information to find the party at fault and decide fairly. The print has no main clause (item 3).
- **8.3 F06**: the closing sentence about giving a receipt at loading and taking it back at unloading (item 3). The same receipt rule is tested through **8.0 F13**, which is clear in print (p.176).

[SKIP]: the sub-section lists at the end of 8.1 and 8.2 (navigation only).

### Our book text vs the transcription

I found no meaning errors in our text. Two small points:
- **8.1.4, first sentence:** the print says "የቁጥጥር **ቅድመ** ደረጃዎች ሲባል…", but our text and the title say "የቁጥጥር ደረጃዎች". The meaning is unchanged, and the title matches the printed heading.
- **8.1.4, assistant duty "ተሽከርካሪው ለእረፍት ሲቆም ጤንነቱን መፈተሽ":** in both print and our text, "ጤንነቱን" (its health) refers to the vehicle. The question keeps the book's wording.

### Things to look at

- **Kept-as-printed structure (review items 4 and 5):** 8.1.2 (titled "travel time" but about luggage care) and 8.1 (about people with disabilities, with general customer-service subsections) are tested on their content. Only the title–content fit is doubtful; the facts themselves are not. If you decide to move that content, the 8.1.2 questions should move with it.
- **Uncertain readings:**
  - "ቁልፉና" (p.180, 8.1.5 F01): either reading means "key", so the question's meaning does not depend on it.
  - "ሳይባባሱ" (p.180): the question for 8.2 F05 tests only "በእንጭጩ" (at the start), which is clearly printed.
- **"Whose duty" questions in 8.1.4:** some duties overlap. The driver controls passengers and goods while the assistant controls passenger numbers. The driver looks after the vehicle while the assistant checks it at rest stops. The driver ensures careful boarding while the assistant announces and enforces it. In each of these questions the overlapping role is left out of the options. The supervisor, ticket seller and dispatch worker are used as distractors; they are named in 8.1.4 and 8.1.5, but the book lists no duties for them.
- **Distractors not taken from the book:** a few are general practice, and all are clearly wrong. Examples are following the vehicle in front too closely (8.4), loading heavy items on top of fragile ones (8.0), and a radio failure as a trip interruption (8.1.2).
- **8.2 "ሁላችንም እንጣ":** the transcriber noted a possible label/definition mismatch, but the review list and the coordinator say it matches (lose–lose). The questions test it as lose–lose.
- **Wording about disability:** "አካል ጉዳተኞች / አካል ጉዳተኛ ተሳፋሪ" is used throughout, as in the book.


