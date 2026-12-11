# Chapter 1 reading material: review list

Chapter 1 (`zey-drive-content/book/ch01/`, 34 sections) is rewritten in our own Amharic wording, from `materials/transcribed/1.1.1.md` … `1.3 and 1.4.md`. Facts, numbers, rules and sign meanings follow the print. Imported into the local DB and published as release v3 on 2026-12-11. Chapter 1 is the only free chapter.

## Please confirm first (rules where we changed or could not settle the print's meaning)

1. **1.2.7 reversing (p.41):** the print says reversing *is allowed* at junctions and traffic islands. We wrote *never* at a junction or island (a "not" looks missing). Check the regulation.
2. **1.2.2 being overtaken (p.37):** we wrote the driver must *not* speed up (the print's verb is missing).
3. **1.2.7 lane change (p.40):** we wrote "only once it is confirmed *not* dangerous" (the print says the reverse).
4. **1.2.7 middle lane (pp.40–41):** we wrote that it may be used only to turn left, to overtake, or when the lane is reserved for your direction.
5. **1.3/1.4 penalties:** the 4th repeat of a serious offence is cut off in the print (p.47→48). The row is left out; it is probably "licence revoked". Add it from the regulation.
6. **1.4.1 licence codes:** the print's ሀ1/ሀ2 are written as ህ1/ህ2 (ህዝብ). Confirm the official codes, and the minimum ages (18/20/24) and school grades (4/8/8).
7. **1.1.2 Table 1.2 row 22:** the print says stopping is completely forbidden; under the convention this sign means no parking. Kept as printed.
8. **1.1.3 junction distances (p.21):** 50 m vs 30 m don't line up. Kept as printed; check before writing questions.
9. **1.1.4.2 police signals:** the gesture descriptions come from poor drawings, with directions taken relative to the officer. Check against the police manual.
10. **Sign image `media/signs/1.1.2/25.png`** has meaningless Ethiopic text on it and needs regenerating.

Everything below is the full per-part list written while rewriting.

## Fork A — 1.1, 1.1.1 (book pp. 2–9) and traffic-signs.yaml w-25/26/28/38

### Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| p.6, row 26 | "ወደግራ የሚታጠፍ አደገኛ ኩርባ /ምልክቱ ሲዞር ወደቀኝ የሚታጠፍ አደገኛ ኩርባ…" (the slash is never closed; two ideas run together) | Dangerous curve to the left; when the board is turned to face the other way, it marks a dangerous curve to the right. | Untangled the broken sentence; the meaning is unchanged. The picture is a chevron board, not a triangle. |
| p.6, rows 25/26/28 and p.7, row 38 (traffic-signs.yaml only) | The yaml came from the old OCR, which had these four rows mixed up (row 25 held row 26's curve text; row 28 held row 25's wind text; row 38 had row 28 merged into it). | w-25 is side wind, w-26 is the left/right chevron curve, w-28 is two single roads merging into one, and w-38 is the start of a divided road, all as printed. The w-25, w-26 and w-28 names were changed to match. | The old OCR was wrong and the scan is right. The book table in 1.1.1.md had the same mix-up and is now fixed too. |
| p.5, row 21 | "በአንድ አቅጣጫ ብቻ ለማሽከርከር በተፈቀደበት መንገድ…" | Same meaning, reworded. | No change in meaning; listed only because the old row had the typo "አቅጣጭ". |

There were no rule-level misprints in this part. We fixed these typos silently: ተቋሟት→ተቋማት, ማህዘን→ማዕዘን, አቅጣጭ→አቅጣጫ, መጫዎቻ→መጫወቻ, and row 16's missing "በ" before 170.

### Missing figures

None. Pages 2–9 have no figures other than the 53 signs, and all 53 are in `media/signs/1.1.1/`.

### Other notes

- Row 16 (the 250/170/100 m countdown markers): the print says "የተደጋገመ የባቡር ሐዲድ ማቋረጫ" (a repeated railway crossing). We wrote it as markers that warn repeatedly of a nearby crossing, which is what the picture shows. Please confirm.
- 1.1.md: the list of sub-sections under the intro is our own navigation aid. It is not in the print.

## Fork B — 1.1.2, 1.1.2.2, 1.1.2.3, 1.1.2.4 (book pp. 9–17)

### Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| 13 | Table 1.2 row 28 ends "የተከለከ" (cut off), with a broken quote "#መጨረሻ;" | "…ለአጭርም ሆነ ለረጅም ጊዜ ማቆም ክልክል ነው" with "መጨረሻ" in quotes | Completed the cut-off word and fixed the quote |
| 13 | Table 1.2 row 37 ends "የተከለከ" (cut off) | "…ማለፍ አይፈቀድላቸውም" | Completed the cut-off word |
| 15 | Table 1.4 row 5 (yield triangle): "በመንገደኛ መንገድ ላይ ለተላላፊ ቅድሚያ በመስጠት…" | "በመንገዱ ላይ ለሚተላለፉ ተሽከርካሪዎችና መንገደኞች ቅድሚያ ሰጥቶ በጥንቃቄ ማለፍ" | "መንገደኛ መንገድ" is unclear (maybe a misprint for "እግረኛ መሻገሪያ"). I kept the general meaning: give way to passing traffic. **Please review.** |
| 16 | Heading "መረጃ ሰጪ የመንገድ **ላይ** ምልክቶች" | "…የመንገድ **ዳር** ምልክቶች" | Matches the body text and the other headings |
| 17 | Table 1.6 has one description for two unnumbered signs | Two rows, both with the shared meaning, plus a short description of the place names on each sign | Readability; the place names come from the sign images |
| 10, 13 | "ከሁለት እግር በላይ" | "ከሁለት በላይ ጎማ" | "እግር" here means a wheel |
| 9 | "ቅድሚያ ስጥ" (2nd person masculine) | Neutral wording throughout ("…መስጠት ያስፈልጋል") | House style |

**Added notes (not in the print), shown as callouts:**
- **Table 1.2:** rows 29, 31, 34, 35 and 36 are blue "permitted" signs.
- **Table 1.4:** rows 6–7 are mandatory signs and rows 8–9 are lane-speed signs.

**Kept as printed, but please check before writing questions:**
- **Table 1.2 row 22** (blue sign with a single slash). The print says stopping is absolutely forbidden. Under the Vienna Convention this sign means *no parking*. Row 28 (the X) is the one that means *no stopping*.
- **Table 1.2 row 24 and Table 1.4 row 4** both say "give way to oncoming traffic". They are two different pictures.
- **No 1.1.2.1 heading.** Table 1.2 sits in 1.1.2 itself. The children are therefore 1.1.2.2 (sort 10), 1.1.2.3 (sort 20) and 1.1.2.4 (sort 30).

### Missing figures

None; every sign has an image.

**Image to fix:** `media/signs/1.1.2/25.png` (the customs stop sign) shows the meaningless Ethiopic text "በበአደሚርኙ" above "DANGER". Regenerate it with "DANGER" only or with correct Amharic text.

# Ch01 review — fork C (1.1.3, 1.1.3.1, 1.1.3.2, 1.1.3.3)

Source: materials/transcribed/1.1.3.md (book pp. 17–26)

## Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| p.19 | "ባልተቆራረጠ /ድፍን/ ለሁለት ሲከፈል" (missing "መስመር") | "ባልተቆራረጠ (ድፍን) መስመር የተከፈለ መንገድ" | Evident omission. Compare the parallel sentence on p.20. |
| p.18 | Mixed-subject sentence ("ሁሉም አሽከርካሪዎች … መቅደም የፈለገ አሽከርካሪ … አልፎ መሄድ ይቻላል") | Split into two clear sentences: everyone keeps their own direction; anyone turning, U-turning or overtaking may cross the broken line with care | Grammar only; same rule. |
| p.22 | "በመንገዱ ቀኝ እና ዳርቻ" | "በመንገዱ ቀኝ ዳርቻ" | Evident typo. |
| p.22 | "አለአግባብ አቁሞ መሄድ" in a painted bay (manner not stated) | "ከመስመሩ ወጥቶ ወይም ሥርዓቱን ሳይጠብቅ" | The manner comes from FIG-09 (a car parked across the bay lines). Please confirm. |
| p.26 | "ቅድሚያ ለተላላፊ" | "ለሚተላለፈው ትራፊክ" | "ተላላፊ" has no noun after it, so we used a neutral word. Please confirm whether pedestrians are meant as well. |
| p.21 | **Kept, unclear:** "choose a lane / overtake before the solid part *or* 50 m from the junction; no lane change or overtaking *within 30 m* once on the solid line" | Both distances kept as printed (50 m and 30 m) | The two figures conflict. Check them against the regulation before writing questions. |
| p.25 | **Kept, unclear:** "አቅጣጫ አመላካች ቅብ" is defined as "no driving in dotted-paint areas", but then the text describes marker posts and chevron boards, which are not road paint | Kept both parts as printed | The print mixes paint and roadside posts under one heading. |
| p.25 / p.26 | Captions: bend to the left (p.25), bend to the right (p.26) | Kept | Check the drawings' direction when redrawing them. |

Other changes: typos fixed (ረግጠ→ረግጦ, መሔድ→መሄድ, መልእክት), the subject–verb agreement on p.19 fixed, and the parking prohibitions turned into a bulleted list. The "you must park off the road on the right" sentence (p.24) moved to the start of the parking subsection. Nothing was added or dropped.

## Missing figures (none have media; each is described in the text instead)

| Page | What | Section |
|---|---|---|
| p.18 | FIG-01: zebra crossing with cars waiting | 1.1.3.2 |
| p.19 | FIG-02: broken centre line, overtaking, turning and U-turn across it | 1.1.3.2 |
| p.19 | FIG-03: solid centre line, the forbidden crossing | 1.1.3.2 |
| p.20 | FIG-04: solid and broken pair; the broken side may cross ("ይቻላል") | 1.1.3.2 |
| p.20 | FIG-05: painted traffic island; across it "አይቻልም", through the gap "ይቻላል" | 1.1.3.2 |
| p.21 | FIG-06: junction approach (broken line turning solid, lane arrows) | 1.1.3.2 |
| p.21 | FIG-07: one-way three-lane road | 1.1.3.2 |
| p.22 | FIG-08: parking within 12 m of a junction corner | 1.1.3.3 |
| p.22 | FIG-09: painted parking bays, wrong and correct | 1.1.3.3 |
| p.23 | FIG-10: parking at a fuel-station entrance | 1.1.3.3 |
| p.23 | FIG-11: double parking | 1.1.3.3 |
| p.23 | FIG-12: stopped in an arrow-marked lane | 1.1.3.3 |
| p.24 | FIG-13: parked beside a hatched island, narrowing the road | 1.1.3.3 |
| p.24 | FIG-14, FIG-15: lay-by on the right | 1.1.3.3 |
| p.24 | FIG-16: car stopped on a zebra crossing | 1.1.3.3 |
| p.25 | FIG-17: car blocking a compound exit | 1.1.3.3 |
| p.25 | FIG-18: left bend with marker posts and chevron board | 1.1.3.3 |
| p.26 | FIG-19: T-junction chevron board and posts | 1.1.3.3 |
| p.26 | FIG-20: right bend with posts and chevron board | 1.1.3.3 |
| — | Give-way road marking: described in the book but has no picture; a drawing should be added | 1.1.3.3 |

## 1.1.4 – 1.1.4.4 (fork D)

### Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| p.27 (1.1.4.1) | Pedestrian light keeps "pedestrians **and vehicles**" from crossing while they move (garbled clause) | Pedestrians must not cross while vehicles move; they may cross when vehicles stop | The printed clause makes no sense; this is the evident intent |
| p.29 (1.1.4.1) | Green: "ይህ አሽከርካሪዎች … ማለፍ አለባቸው" (word missing) | Drivers must go in the direction they chose and watch for late pedestrians | Missing word only; meaning unchanged |
| p.30 (1.1.4.1) | Paired arrow lights: 4 bullets, the 4th with the unclear "ከአናቱ" | A 2-row table: left-arrow head red + straight/right green, and the reverse | "ከአናቱ" read as "the arrow above the head". The bullets are restated as two phases |
| p.31–32 (1.1.4.2) | Police signals: meaning text only, with the gesture shown in the picture | Added a "hand position" column describing each gesture, from the drawings (FIG-11..17) | No images exist. **The gestures are our reading of poor drawings; check them against the current police manual** |
| p.31–32 (1.1.4.2) | "from the front / behind / right / left" is not defined | Intro says the directions are relative to where the officer stands | This is an interpretation; please confirm |
| p.32 (1.1.4.2) | "ከግራ ወደ ቀኝ ቀጥታ ወደ ቀኝ ቀኝና ወደግራ" | From left to right: go straight, or turn right or left | The repeated word ቀኝ was dropped |
| Numbering (1.1.4.3 / 1.1.4.4) | 1.1.4.3 is an empty heading. 1.1.4.4 is a run-on sentence followed by all the hand-signal content | 1.1.4.3 holds the turn and move-off hand signals (pp.33–35). 1.1.4.4 holds the "when indicators or brake lights fail" situations list | Avoids an empty section and matches the topic mapping. The order within the print is otherwise kept |
| p.32 (1.1.4.4) | "የሚያዩትን ተሽከርካሪ እንዲያልፍ ሲፈቅዱ" | "the vehicle following them" | Evident intent |
| p.32 (1.1.4.4) | The list includes overtaking, lane change, U-turn, letting another vehicle pass, and stopping | Kept all items | **The print gives no hand signal for stopping, U-turn, overtaking or letting another vehicle pass.** Only turning and moving off are described. Consider adding the standard signals from the official manual |
| p.33 (1.1.4.3) | Right-hand-drive signal: garbled "ተበበርባሪን አየነዱ ወደ ግራ⟦?⟧" | Read as a right-hand-drive car turning **left** | Fits the bullets ("ከቀኝ ወደ ግራ") |
| 1.1.4.3 callout | (not in print) | Note: the hand out of the window is always the one next to the driver's seat; the other holds the wheel | A summary of the four car cases in the print. It adds no new rule |
| 1.1.4.2 callout | (not in print) | "Pictures will be added soon" | Placeholder until the figures exist |

### Missing figures

| Page | What | Section |
|---|---|---|
| p.27 | FIG-01/02: pedestrian signal, red lit and green lit | 1.1.4.1 |
| p.28–30 | FIG-03..08: three-lamp vehicle signal in each state (red, flashing red, red+amber, green, amber, flashing amber). SVG or animation recommended | 1.1.4.1 |
| p.30 | FIG-09/10: paired arrow-disc signal heads, both phases | 1.1.4.1 |
| p.31–32 | FIG-11..17: the 7 police hand signals. Redraw as one consistent set with a top-down junction diagram each | 1.1.4.2 |
| p.33–35 | FIG-18..23: driver and rider hand signals (left-hand drive and right-hand drive, left and right turns, bike left and right) | 1.1.4.3 |

## 1.2 – 1.2.8 (fork E)

### Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| 37 (1.2.2) | Overtaken driver: "... ከመመለሱ በፊት የጉዞውን ፍጥነት መጨመር።" (no verb; old OCR even says "ይችላል") | The overtaken driver must **not** speed up until the overtaking vehicle has fully passed and returned safely to the right ("ፍጥነት መጨመር የለበትም") | The verb is missing; the rule is clearly a prohibition. |
| 40 (1.2.7) | Lane change is forbidden "unless it is confirmed that it **causes** danger" (አደጋ የሚያስከትል መሆኑን ካልተረጋገጠ በስተቀር) | Changing lane is allowed only once it is confirmed it will **not** cause danger | Logic reversed in print; the matching rule on p.41 uses "የማያስከትል ... ካላረጋገጠ". |
| 40–41 (1.2.7) | Middle-lane list: "ወደ ግራ ለመጠምዘዝ **ከሆነ**", "ሌላ ተሽከርካሪ ለመቅደም ካልሆነ", "... ካልተመደበ በስተቀር ... አይፈቀድለትም" | Rewritten positively: the middle lane of a 3- or 5+-lane road may be used **only** to turn left, to overtake, or when that lane is reserved for traffic in the driver's direction | "ከሆነ" doesn't fit the "unless" list; all three are exceptions. |
| 41 (1.2.7) **CHECK** | Reversing (printed as a 4th bullet of the left-turn list): reversing is **permitted** at any junction and traffic island when necessary and with care | Reversing is allowed only when strictly necessary and with proper care; reversing at junctions and traffic islands is **not** allowed | A negation looks missing (the regulation forbids backing at junctions/islands). Please confirm against the current traffic regulation before writing questions on it. |
| 37 (1.2.2) | Heading "የተሽከርካሪን እንቅስቃሴ የሚወስኑ0" | "የተሽከርካሪን እንቅስቃሴ የሚወስኑ ህጎች" | Missing word / stray "0". |
| 36 (1.2.1) | "ሠንጠረዥ1.6" (number already used in 1.1.2) | "ሠንጠረዥ 1.7 የፍጥነት ገደብ በተሽከርካሪ ጠቅላላ ክብደት እና በመንገድ ደረጃ" | Duplicate table number; 1.7 is the next free number in ch.1 (the 1.4.1 licence table has no number). |
| 35 (1.2.1) | "... ከሚፈቅድለት ፍጥነት በላይ ማሽከርከር አያስችለውም" | "... በላይ ማሽከርከር የለበትም" | Odd verb; rule means "must not". |

### Kept as printed but unclear (please check)

| Page | Section | Issue |
|---|---|---|
| 39 | 1.2.5 | "ሌሎች ተሽከርካሪዎች ሲሆን የማያቋርጥ ነጭ መብራት ካልበራ በስተቀር በማብሪያ ጊዜ ... ማቆም የለበትም" is a fragment; we wrote "other vehicles must not stand on the road at lighting-up time without a steady white light". Possibly meant motorcycles (excepted in the previous bullet). |
| 41 | 1.2.7 | Left turn from a one-way road **into a two-way road**: the print says exit "holding the left edge of the two-way road". In right-hand traffic that reads as the oncoming side; the intent is probably "just right of the centre line". Kept as printed. |
| 40 | 1.2.7 | "በትራፊክ ደሴት ዙሪያ ... የደሴቱን ቀኝ አቅጣጫ ብቻ ተከትሎ" — kept literally (keep the island on which side is ambiguous). |
| 42 | 1.2.8 | Heading mentions length and width but the section only gives axle weights. Heading kept. |
| 39 | 1.2.4 | "ከሌላ ተሽከርካሪ ተቃራኒ አንፃር ... ማቆም የለበትም" (unless road > 12 m) — rendered as "not opposite another parked vehicle". |

### Layout changes (no meaning change)

- 1.2.7: the p.42 bullet "do not cross to another lane when view is obstructed" moved from the end of the left-turn list into the lanes subsection; the general "check before turning/changing direction/moving off" rule moved to the top; reversing given its own subsection.
- 1.2.3: the "do not follow an emergency vehicle within 100 m" rule separated as a rule for other drivers.
- 1.2.8: axle limits shown as a table.

### Missing figures

None (this part of the book has no pictures).

## Fork F — 1.3 and 1.4 (book pp. 42–47)

### Meaning corrections

| Page | Print says | We wrote | Why |
|---|---|---|---|
| 43 (1.3.1) | "ከአንድ አቅጣጫ የሚመጣ ተሽከርካሪ ኋላ ወይም አሽከርካሪ ሊያየው ከማይችልበት ..." (garbled word order) | Do not cross from behind a stopped vehicle or from any place where a driver coming from one direction cannot see you | Evident intended rule |
| 44 (1.4.1) | Public transport categories printed "ሀ1 / ሀ2" | ህ1 / ህ2 | The letter is for ህዝብ; ሀ matches the list letter (misprint). Check against the official code names |
| 44–45 (1.4.1) | Inconsistent codes: -ታ1, ደ-1, ደ-2, ደ3, ፈ1, -ፈ2 | Normalized to ሞ, አ, ታ1, ታ2, ህ1, ህ2, ደ1, ደ2, ደ3, ፈ1, ፈ2 | Consistency only |
| 45 (1.4.1, ደ2) | "... የደረቅ ጭነት ማመላለሻ ያለ ተሳቢ" | Added ተሽከርካሪ | Missing word |
| 46 (1.4.4) | Muddled lead-in: "to suspend the licence, may require a medical check/skills test", and the 3rd bullet ends "... ፈቃዱን ማገድ" | The authority may require a medical check, a skills test or both, and may suspend the licence, when: (offence record / health problem / unsatisfactory driving ability) | Evident intent; please review |
| 46 (1.4.3) | "እድሜው 55 ዓመት በላይ" | ከ55 ዓመት በላይ | Missing ከ |
| 46 (1.4.3) | "60 ቀን ውስጥ ሳያሳድስ የቀረ" | Kept as printed: not renewed within 60 days → renewed after passing a practical test | The print doesn't say 60 days from when (presumably from expiry); kept the print's meaning |
| 47 (1.4.5) | 4500 and 7500 offences merged in one bullet | Split into two table rows | Layout fix |
| 47 (1.4.5) | "ከባድ ጥፋት ... ለአራተኛ ጊዜ የፈፀመ፡- መንጃ ፈቃዱ" (cut off; penalty missing) | **Omitted** | Penalty not printed anywhere. By analogy (5th simple → revoked) it is probably "revoked", but that is unverified. Confirm from the regulation and add a row |
| 45 (1.4.2) | Minimum ages 18 / 20 / 24 and grades 4 / 8 / 8 | Kept as printed, in a table | Transcriber flagged: check against the current regulation before writing questions |
| 42–44 (1.3, 1.4) | No intro text under 1.3 and 1.4 | Wrote short teaser paragraphs and a list of subsections | The dialect needs a plain first paragraph; no new rules added |

### Missing figures

None. This part of the book has no pictures.

