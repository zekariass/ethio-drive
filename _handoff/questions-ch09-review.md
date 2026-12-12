# Chapter 9 questions: review list
**255 questions** for chapter 9, motorcycle riding (`zey-drive-content/questions/9.*.yaml`, 15 files), 39 of them true/false. Written on 2026-12-12 by agent(s) QS, QT, using the chapter 1 method:
- Fact checklists in `zey-drive-content/facts/9.*.md` hold **197 testable facts**, and every one has at least one question.
- **23 facts are [CONFIRM]** and have no questions until you confirm them.
- Answer-option lengths were balanced afterwards, so the correct answer is not given away by being the longest option.
- Check: `python tools/question-coverage.py --prefix 9. --list`, `node tools/validate-questions.js` and `node tools/option-length-report.js` (from `zey-drive-content/`).

## Please look at first

1. **Settled corrections, tested on purpose (2–3 questions each):** keep to the **right** edge (the print says left, p.197), and a following distance of **3 seconds**, 4 in bad weather (the print says "3 minutes", p.191).
2. **Held back ([CONFIRM]), no questions:**
   - Counter-steering, and the front brake "75% more" (p.188). q-9.2.3-008 tests only that high-speed turning needs a different technique; unpublish it if you want nothing near counter-steering.
   - The face-protection rewording, "መተጣጠፊያ", the clutch "lever", and the 9.2 structure.
   - Night riding (the 50 m headlight rule), braking on gravel, alcohol "numbing" and "spreads", and the 40 cm kerb distance.
   - The hill start (9.2.3, "kept as printed"). The technique is standard, so confirming it lets 5 facts get questions.
   - "Kept as printed" rules from 9.2.6 and 9.2.9: the downhill vehicle gives way, overtaking only on the left, no overtaking as a third vehicle, and turning the wheel to the kerb when parked downhill. All four look standard and correct, and two are key exam facts, so confirm them and questions can be added quickly.
3. **Our book text, corrected:** 9.2.5's following-distance bullet now says "the vehicle in front (ከፊታቸው ካለው)", so it can't be misread as the vehicles behind.
4. **Not changed, please check:**
   - 9.2.5's first sentence says distance from vehicles "behind", as printed, but it probably means the vehicle being followed.
   - 9.2.1's footrest "brake and gear" and 9.1.1's glasses "underneath" are our elaborations.
   - 9.2.3: "is not very hard" for the print's "may not be very hard".
5. **Readings questions depend on:** "ከባድ ማርሽ" read as low gear (q-9.2.8-008/009). The 3-second roadside-post method in an explanation (q-9.2.4-009) is not in the book.

Full per-agent notes follow.

## Chapter 9 questions, agent QS (9.1–9.2.3)

Files written: `zey-drive-content/facts/{9.1,9.1.1,9.1.2,9.2,9.2.1,9.2.2,9.2.3}.md` and `zey-drive-content/questions/` (same seven names, `.yaml`).
Topic: `motorcycle` on every question. No media (chapter 9 has no figures).

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 9.1 | 2 | 1 | 0 | 1 | 3 |
| 9.1.1 | 34 | 33 | 1 | 0 | 39 |
| 9.1.2 | 5 | 5 | 0 | 0 | 7 |
| 9.2 | 13 | 12 | 1 | 0 | 19 |
| 9.2.1 | 10 | 9 | 1 | 0 | 13 |
| 9.2.2 | 4 | 4 | 0 | 0 | 6 |
| 9.2.3 | 49 | 40 | 9 | 0 | 56 |
| **total** | **117** | **104** | **12** | **1** | **143** |

- Difficulty: 65 / 61 / 17 (45% / 43% / 12%). TRUE_FALSE: 22 (15%).
- `validate-questions.js`: 143 questions, 0 errors, 0 warnings. `question-coverage.py --prefix 9.`: all seven sections OK, every testable fact covered.

### [CONFIRM] facts (no questions)

- **9.1.1-F12**: *not* wearing face/eye protection exposes the rider, and using it is a precaution. Reason: review item 6 (the print says the protection itself "can expose"). The printed protection facts (it reduces face injury and guards against dust, rain, insects and thrown objects) are tested.
- **9.2-F13**: the closing sentence saying what 9.2.1–9.2.9 cover. Reason: the 9.2 title/structure (kept as printed); it is only a list of contents anyway. The dashboard instrument facts are tested.
- **9.2.1-F06**: handlebar controls go "below the wrist". Reason: review item 7, the uncertain reading "መተጣጠፊያ" (p.186).
- **9.2.3-F07, F08**: counter-steering (push the grip on the side away from the turn; "push the left grip to turn right"). Reason: review item 3.
- **9.2.3-F11**: the front brake has "75% more" power than the rear. Reason: review item 4.
- **9.2.3-F24–F28**: the hill start (why it is used, plus its four steps). Reason: the Fork V table row for p.190 says "Kept as printed", and the brief makes every such row [CONFIRM]. **Not in the coordinator's list; I added it under the brief's rule.** The printed technique is the usual one: hold the front brake, move to the rear foot brake to free the right hand for the throttle, ease out the clutch, then release the rear brake. If you confirm it, these five facts can get questions quickly.
- **9.2.3-F29**: releasing the clutch suddenly can lift the front wheel or stall the engine. Reason: review item 7, where the clutch "pedal" became "lever" (p.190).

### Our book text vs the transcription (not fixed; please check)

1. **9.2.1, foot position:** our text says the footrests let the rider "use the brake and gear quickly" (ፍሬንና ማርሽን በፍጥነት ለመጠቀምም ያስችላል). The print only says "so that [it] can be used quickly" (በፍጥነት መጠቀም እንዲቻል) and does not name brake and gear. Our reading is reasonable, since those are the foot controls, but it adds words. q-9.2.1-010 uses it as one of the correct-by-the-book options in a "which is NOT" question.
2. **9.1.1, eye/face protection requirements:** our text says protection must allow wearing glasses "underneath" (ከስራቸው). The print only says "allow wearing glasses". q-9.1.1-020 says "ከስሩ".
3. **9.2.3, steering at low speed:** the print hedges ("may not be very hard", ላይሆን ይችላል). Our text states it plainly ("is not very hard", አይደለም). q-9.2.3-005 (TRUE_FALSE) follows our text.
4. **9.2.3, hill start step 4:** print "when the engine reaches a good state" (በጥሩ ሁኔታ ላይ ሲደርስ); ours "when the engine has enough power". Minor, and it is [CONFIRM] anyway.
5. **9.2:** the opening sentence listing what the indicators show is ours, not printed. It summarises the printed items correctly. q-9.2-001 is based on it.

### Things for the user to look at

- **q-9.2.3-008** tests only that high-speed turning needs "a steering technique different from the low-speed one" (9.2.3-F06). It says nothing about the left/right direction (the [CONFIRM] part), and the claim is true either way. If you want nothing near counter-steering until item 3 is settled, unpublish this one.
- **Distractors not taken from the book.** They are clearly wrong but are general knowledge: earphones as an item of motorcycle clothing (q-9.1.1-002); a tinted visor as a requirement (q-9.1.1-019); cotton, silk and wool as clothing or glove materials; sandals as boots; yellow and blue as the neutral-light colour (q-9.2-004); the odometer, mirror and footrest as "not a control" (9.1.2). The rest come from neighbouring facts in the same sections.
- **The engine-start order question** follows our book's order (key On, then check neutral, then squeeze the clutch, then press the starter) and the book's wording "most motorcycles".


## Chapter 9 questions: agent QT (9.2.4–9.4)

Files written (all in `zey-drive-content/`):
- facts/9.2.4.md, 9.2.5.md, 9.2.6.md, 9.2.7.md, 9.2.8.md, 9.2.9.md, 9.3.md, 9.4.md
- questions/9.2.4.yaml, 9.2.5.yaml, 9.2.6.yaml, 9.2.7.yaml, 9.2.8.yaml, 9.2.9.yaml, 9.3.yaml, 9.4.yaml

Checks: `node tools/validate-questions.js 9.2.4 … 9.4` gives 112 questions, 0 errors and 0 warnings. `python -I tools/question-coverage.py --prefix 9. --list` shows OK for all eight sections.

| section | facts | testable | [CONFIRM] | [SKIP] | questions |
|---|---|---|---|---|---|
| 9.2.4 | 9 | 9 | 0 | 0 | 13 |
| 9.2.5 | 20 | 19 | 1 | 0 | 18 |
| 9.2.6 | 21 | 17 | 3 | 1 | 19 |
| 9.2.7 | 8 | 8 | 0 | 0 | 13 |
| 9.2.8 | 11 | 10 | 1 | 0 | 13 |
| 9.2.9 | 5 | 3 | 2 | 0 | 5 |
| 9.3 | 13 | 10 | 2 | 1 | 13 |
| 9.4 | 19 | 17 | 2 | 0 | 18 |
| **total** | **106** | **93** | **11** | **2** | **112** |

Mix: 95 single-choice and 17 true/false (15%). Difficulty: 52 at level 1, 50 at level 2 and 10 at level 3.

### Settled corrections: tested
- **3-second following distance** (print p.191 says "3 ደቂቃ"):
  - 9.2.4-F06: q-9.2.4-007, -008, -009.
  - 9.2.5-F11: q-9.2.5-007, -008, -010.
  - 4 seconds in bad weather (9.2.5-F14): q-9.2.5-009, -010.
  - Distractors use 1 s, 2 s, ½ s and "3 m". 4 s is never a wrong option where the stem asks for the minimum, because "at least 3 s" would make 4 s true as well. The misprint "3 minutes" is not used as an option.
- **Keep to the RIGHT edge** (print p.197 says LEFT):
  - 9.3-F11/F12: q-9.3-010, -011, -012.
  - Also q-9.2.5-017 (keeps the right lane, p.193) and q-9.2.6-005 (keep to the right edge when meeting oncoming traffic).

### [CONFIRM] facts (no questions)
From the confirm list given to me:
- 9.3-F09, F10: if riding at night is unavoidable, use a headlight that shows at least 50 m; never ride if it shows less than 50 m. Reason: review item 5 (the night-riding relabel). The fork W Notes also list "minimum 50 m headlight reach" under "check before writing questions". Only the night *dangers* (F08) are tested, in q-9.3-009; they hold under either label.
- 9.2.8-F11: braking at speed can make the motorcycle skid and overturn. Reason: item 7, the garbled p.196 sentence.
- 9.4-F12: alcohol has a "numbing" effect on the central nervous system. Reason: item 7.
- 9.4-F13: alcohol "spreads" quickly in the blood. Reason: item 7. The rest of that sentence (it reduces normal brain function and harms decision-making, emotions and behaviour) is clear in print and is tested in q-9.4-010.
- 9.2.9-F05: 40 cm from the kerb. Reason: item 7 ("ማንቲ ሜትር"). The rest of the sentence (park parallel to the kerb, for a short or long stop) is tested in q-9.2.9-004 and -005.

**Added by me.** The review list's fork W Notes say these are "Kept as printed (not misprints, but check before writing questions)". The brief says a kept-as-printed fact is [CONFIRM], so they have no questions yet:
- 9.2.6-F08: on hills, the vehicle going downhill gives way to the one going uphill.
- 9.2.6-F15: overtaking is allowed only on the left.
- 9.2.6-F18: overtaking as a third vehicle (triple overtaking) is forbidden.
- 9.2.9-F03: when parked downhill, turn the front wheel towards the nearest edge.
- 9.2.5-F10: "there must always be enough distance between the rider and the vehicles following *behind*". Our text and the print (p.192) both say this, but the rest of the paragraph is about the vehicle *in front*. It is probably meant as the vehicle being followed. This one is **not** in the review list; it is my finding.

All five match standard rules and the rest of the book. If the user confirms them, I can write 1–3 questions each quickly. Overtaking only on the left and the triple-overtaking ban are important exam facts.

### Our book text vs the transcription (not fixed; reported)
1. **9.2.5, `## የሚጠበቅ ርቀት`, first sentence:** "አሽከርካሪው በሚያሽከረክርበት ጊዜ ሁሉ በራሱና ከኋላው በሚከተሉት ተሽከርካሪዎች መካከል በቂ ርቀት መኖር አለበት።"
   - This is faithful to the print, but it talks about vehicles behind while the next sentences are about the gap to the vehicle in front (see 9.2.5-F10 above).
   - Suggestion: "…በራሱና ከፊቱ ባለው ተሽከርካሪ መካከል…", if the user agrees.
2. **9.2.5, first bullet under `## የሚጠበቅ ርቀት`:** "በየትኛውም ፍጥነት ቢሆን **ከሚከተሉት ተሽከርካሪ** ቢያንስ የ3 (ሶስት) ሰከንድ ጉዞ የሚያህል ርቀት ወደ ኋላ ቀርቶ ማሽከርከር ያስፈልጋል።"
   - The print has "ከምንከተለው ተሽከርካሪ" (from the vehicle *we follow*). Our "ከሚከተሉት" can be misread as "the vehicles following them".
   - Suggestion: "ከሚከተሉት ተሽከርካሪ" → "ከፊታቸው ካለው ተሽከርካሪ".

I found no other mismatches. All numbers (3 s, 4 s, 50 m, 40 cm) and all list items match the transcription, apart from the corrections the review list already records.

### For the user to look at
- **Reading questions depend on:**
  - q-9.2.8-008 and -009 read "ከባድ ማርሽ" as the low (pulling) gear. The distractors are "the last, fast gear", "in neutral" and "engine off".
  - q-9.2.4-009 explains the 3-second gap as the time taken to reach the same roadside post. This applies the book's "የ3 ሰከንድ ጉዞ የሚያህል ርቀት"; the post method itself is not in the book.
- **Scenarios with added context:**
  - q-9.2.7-002 and -004 specify a crossroads "ምልክት የሌለበት" (without signs or lights), so that only the book's give-way rules apply.
  - q-9.2.7-002 combines the rules: a vehicle already in the crossroads goes first even if it came from the left.
- **Distractors not taken from the book.** They are plainly wrong but invented (plate numbers, fuel tank, phone battery, traffic police, clothing fashion and similar). In q-9.2.6-013 the wrong line types ("unbroken solid", "double solid", "yellow solid") come from general road-marking knowledge (ch1), not from 9.2.6.
- **Trait examples are ours:** q-9.4-006 (ignoring a known brake fault = negligence) and q-9.4-007 (a wheelie to impress friends = trying to attract attention). The book lists the traits without examples.
- **"Hand brake" in 9.2.9-F02** (kept as printed per the review Notes) is never used as an answer. The questions test switching off the engine, locking the ignition and removing the key; the explanation says only "the device that keeps it from moving".


