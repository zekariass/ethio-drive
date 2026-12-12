# Chapter 6 questions: review list
**228 questions** for chapter 6, dry cargo (`zey-drive-content/questions/6.*.yaml`, 21 files), 28 of them true/false. Written on 2026-12-12 by agent(s) QP, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/6.*.md` hold **154 testable facts**, and every one has at least one question.
- **12 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 6. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Held back ([CONFIRM]), no questions:**
   - The 6.1.1 classification fixes: the compressed-gas wording (argon, CO, ammonia, helium), battery acid only under acids, poisons not called flammable, "nothing may pass from one package to another", and "outside the permitted amount".
   - The missing legal-load formula (6.5.1).
   - The height of underpasses and bridges (6.5, "kept as printed").
   - All three mixed-load points (6.5.2), and the related 6.6.4-F11.
   - The 25 ft no-smoking distance (6.6.5). The no-smoking rule itself is tested.
2. **Diesel, a new finding:** our text, like the print, lists diesel as a flammable that "ignites below 23 °C". Diesel's flash point is well above that, usually over 52 °C. No question uses it, but the book text should be corrected or flagged.
3. **Tested, but next to the mixed-load item:** 6.5.3-F09 (decide the order when loads differ) and 6.6.4-F15 (heavy at the bottom, fragile on top). Recheck these if mixed loads are ruled "never".
4. **Our own intros:** 6.1 and 6.6 have no text in the print, and we wrote intro sentences. Each gets 2 questions; they can become [SKIP] if you prefer.
5. **The 6.3 package symbols** are asked in words only, because the images are placeholders.
6. **Small readings:** "ካብ" in 6.1.3 is read as a fastening device (one question).

Full per-agent notes follow.

## Chapter 6 practice questions: agent QP review fragment

Sections: 6.0–6.6.6 (21 sections). Fact checklists are in `zey-drive-content/facts/6.*.md`. Questions are in `zey-drive-content/questions/6.*.yaml`. They all use the `dry-cargo` topic and are `published`.
Checks: `validate-questions.js` (21 files, 228 questions) gives 0 errors and 0 warnings. `question-coverage.py --prefix 6.` shows every section as OK (154/154 testable facts covered).
- **Difficulty:** 100 easy (1), 101 medium (2), 27 hard (3), about 44/44/12 %.
- **True/false:** 28 of 228 questions (12 %).
- **Images:** no question uses media. The 6.3 package symbols are placeholders, so those questions name each symbol in words.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 6.0 | 3 | 2 | 0 | 1 | 3 |
| 6.1 | 2 | 1 | 0 | 1 | 2 |
| 6.1.1 | 29 | 24 | 5 | 0 | 36 |
| 6.1.2 | 7 | 7 | 0 | 0 | 10 |
| 6.1.3 | 4 | 4 | 0 | 0 | 7 |
| 6.1.4 | 8 | 8 | 0 | 0 | 11 |
| 6.1.5 | 7 | 7 | 0 | 0 | 9 |
| 6.2 | 6 | 6 | 0 | 0 | 11 |
| 6.3 | 8 | 8 | 0 | 0 | 13 |
| 6.4 | 8 | 8 | 0 | 0 | 11 |
| 6.5 | 5 | 3 | 1 | 1 | 6 |
| 6.5.1 | 10 | 9 | 1 | 0 | 12 |
| 6.5.2 | 8 | 5 | 3 | 0 | 8 |
| 6.5.3 | 13 | 13 | 0 | 0 | 18 |
| 6.6 | 2 | 1 | 0 | 1 | 2 |
| 6.6.1 | 8 | 8 | 0 | 0 | 11 |
| 6.6.2 | 7 | 7 | 0 | 0 | 9 |
| 6.6.3 | 3 | 2 | 0 | 1 | 3 |
| 6.6.4 | 17 | 16 | 1 | 0 | 22 |
| 6.6.5 | 8 | 7 | 1 | 0 | 13 |
| 6.6.6 | 8 | 8 | 0 | 0 | 11 |
| **total** | **171** | **154** | **12** | **5** | **228** |

### [CONFIRM] facts (no questions until confirmed)

| fact | content | reason |
|---|---|---|
| 6.1.1-F03 | "Gases carried compressed, which can burst": argon, CO, ammonia, helium in steel cylinders | Review item 3: the print says "explosive", but argon and helium are inert. |
| 6.1.1-F06 | Battery acid is listed only under acids, not under flammables | Review item 5 |
| 6.1.1-F09 | Poisons are not called flammable | Review item 4: the print says pesticides and herbicides "will be flammable". |
| 6.1.1-F21 | Nothing may pass from one package to another during the trip | Review table p.153: "kept; meaning vague in print" |
| 6.1.1-F26 | Do not carry liquids "outside the permitted amount" | Review item 6: the print says "below". |
| 6.5-F04 | The load must suit the height of underpasses/bridges (የመሿለኪያ ድልድዮች) | Review table p.157: "kept as printed; read as one item" |
| 6.5.1-F03 | Legal loading capacity worked out by "the following formula" | Review item 2: the formula is not printed and our text leaves it out. |
| 6.5.2-F05 | Loads of different nature, size and weight may not be loaded together | Review item 7 (mixed loads) |
| 6.5.2-F06 | When they must be loaded together, knowing the order reduces damage | Review item 7 |
| 6.5.2-F08 | Bottom-to-top order: iron, oil, salt, pasta | Review item 7 |
| 6.6.4-F11 | Load incompatible loads apart, or cover one and load the other on top | Tied to review item 7. 6.5.2 forbids such loads together; this item gives ways to carry them on one vehicle. |
| 6.6.5-F08 | No-smoking distance of 25 feet (25 ጫማ) | Review item 8. The no-smoking rule itself is tested (F07), but never with the distance. |

**Item 1 (6.3 renumbered as 6.6):** this is a numbering decision only and no fact depends on it. If the numbering changes, only the section codes and the file names change.

### Our book text vs the transcription

I found no meaning errors in our text. Points to note (nothing was changed):
- **6.1.1 flammables:**
  - Our text and the print both list diesel (ናፍጣ) as a flammable that "ignites below 23°C (73°F)". Diesel's flash point is well above 23°C (usually over 52°C), so it does not fit the book's own definition.
  - Diesel is not used in any question. Fact F05 is tested only with matches, fuses and lighter gas.
  - This was not in the review list. Please check it.
- **6.1.3:**
  - The print says "ኮንቴይነሩ የራሱ መሣሪያ ካብ ወይም ልዩ የሆነ መቆለፊያ ክፍል". Our text reads "የራሱ የማሰሪያ መሳሪያ ወይም ልዩ የመቆለፊያ ክፍል".
  - "ካብ" is unclear. Our reading looks reasonable, and q-6.1.3-003 depends on it (correct answer "በማሰሪያው ወይም በመቆለፊያው መታሰሩን").
- **6.6.1:**
  - Our text says to study the customer's warehouse "ጭነት በሚያወርዱበት ጊዜ" (when unloading).
  - The print says "በሚወርድበት ወይም በሚራገፍበት ጊዜ", and later "the warehouse where goods are unloaded or loaded".
  - The difference is small. The questions follow our text and only test unloading.
- **6.4:** "ስንጠቀም" (first person plural) is a style point only.

### Please look at
- **Mixed loads (item 7), further reach:**
  - Two other facts assume that different loads share one vehicle. I kept them testable:
    - 6.5.3-F09 (decide the order when loads differ in size, type and weight): q-6.5.3-011.
    - 6.6.4-F15 (heavy and unbreakable at the bottom, light and fragile on top): q-6.6.4-016, -017, -018.
  - If item 7 is settled as "mixed loads are never allowed", re-check them.
- **Poisons (item 4):**
  - The poison definition (F07) and its examples (F08: pesticides, herbicides) are tested. Flammability is not.
  - The questions on the examples have no "flammable" option. The definition question q-6.1.1-008 offers "ተቀጣጣይ ንጥረ ነገሮች" as a wrong option. It is still clearly wrong under the print, because flammables are defined by temperature.
- **"Kept as printed" in the review Notes:**
  - 23°C (73°F) and pH below 7 are tested (q-6.1.1-004, -005, -012, -013). They are correct as science, and the Notes do not flag them as doubtful.
  - The 6.2 reading "only at set hours" (በተወሰነ ሰዓት ብቻ, print "በሰዓት የተወሰነ") is tested in q-6.2-006.
- **Our own intros:** 6.1 and 6.6 have no text in the print. Their one-sentence intros are tested lightly (2 questions each). Mark them [SKIP] if you prefer.
- **Distractors that are not from the book:**
  - Number distractors:
    - q-6.1.1-004: 7°C (45°F), 37°C (99°F), 100°C (212°F)
    - q-6.1.1-012: pH "exactly seven" and "above ten"
    - q-6.6.5-007: every 4, 6 and 12 hours
    - q-6.1.4-005: "at least ten animals"
  - Many other distractors are generic and clearly wrong, such as price, colour or owner's name.
- **Scenario answers that go one step past the text:**
  - q-6.6.4-007: stop loading while there is a leak. The book says to check that there is no leakage.
  - q-6.1.2-010: correct a spill at once. The book says to correct problems immediately.
  - q-6.6.2-009 uses the numbers 100, 3 and 97.
  - q-6.5.2-008 is about loading on one side. The book says to load toward the middle and spread the load equally over all axles.


