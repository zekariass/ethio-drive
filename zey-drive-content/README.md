# Zey Drive content (ዜይ ድራይቭ)

This folder is the **source of truth for all learning content**: the reading book, topics, traffic signs and the question bank. The authors edit these files. The importer then loads them into the database, and the backoffice publishes them as offline content packs for the mobile app.

The binding format is in `../CONTRACT.md` §2 and §2.1. This README is the authoring guide.

## Folder layout

```
zey-drive-content/
  README.md                  this guide
  settings.yaml              maxOptions (default 4, cap 5), freeMockTests, lease defaults
  licence-categories.yaml    licence categories (codes must match the database seed)
  topics.yaml                topic tree, two levels
  traffic-signs.yaml         sign categories and signs
  book/
    ch01/_chapter.yaml       one folder per chapter (book)
    ch01/1.1.md              one file per section, at any depth
    ch01/1.1.1.md
    ch01/1.1.1.om.md         optional translation of a section (same number)
  questions/
    1.1.1.yaml               questions whose primary section is 1.1.1
  media/
    signs/1.1.1/1.png        images; the media key is the path under media/
```

## General rules

- **The import upserts by `code` (topics, books, questions, signs) or `number` (sections). It never deletes.** To remove something, set `active: false` and import again.
- Every text field is a **language map**: `{ am: "…", om: "…", ti: "…", en: "…" }`. Amharic (`am`) is required. The other languages are optional and fall back to Amharic.
- Files are UTF-8. Quote YAML strings that contain `:` or `#`, or that start with a special character.
- `sort` orders items within their parent. Use steps of 10 (10, 20, 30…) so you can insert items later.
- **Media keys** are paths relative to `media/`, for example `signs/1.1.1/1.png`. Every key you reference must exist as a file, either in `media/` or already in the database. Prefer PNG or WebP, around 600–1200 px.

## `settings.yaml`

```yaml
maxOptions: 4      # number of answer options allowed, 2..5. Letters: ሀ ለ ሐ መ ሠ
freeMockTests: 1   # free mock tests per user
lease: { defaultDays: 14, lifetimeDays: 60 }
devices: { defaultMax: 2 }
```

## `licence-categories.yaml`

```yaml
- code: AUTO
  name: { am: "አውቶሞቢል (አ)", en: "Automobile" }
  description: { am: "እስከ 12 መቀመጫ ያለው ሞተር ተሽከርካሪ…" }
  sort: 20
  isDefault: true
```

The codes are fixed: `MOTO, AUTO, TAXI1, TAXI2, PUBLIC1, PUBLIC2, DRY1, DRY2, LIQUID1, LIQUID2`. Learners see `MOTO, AUTO, TAXI1, PUBLIC2, DRY2, LIQUID2` and `ALL`; `TAXI2, PUBLIC1, DRY1, LIQUID1` are merged into the others and have `active: false`. Keep listing the whole group in `licenceCategories` (for example `[DRY1, DRY2]`).

## `topics.yaml` (two levels)

```yaml
- code: signs                     # level 1
  name: { am: "የትራፊክ ምልክቶች" }
  sort: 10
  isFree: true                    # questions in this topic and its children are free
  icon: signpost                  # lucide icon name
  licenceCategories: []           # [] = all licence categories
  children:
    - code: signs.warning         # level 2: "<parent>.<slug>"
      name: { am: "የሚያስጠነቅቁ ምልክቶች" }
      sort: 10
      sections: ["1.1.1"]         # book sections this topic covers
```

- A question belongs to a topic. Use a level-2 topic whenever one fits.
- **Licence scope.** A topic with `licenceCategories: [DRY1, DRY2]` appears only for those licences. A child inherits its parent's limits: a question is available for a licence only when its topic and the topic's parent both allow that licence.
- A section listed under `sections:` that is not imported yet is linked automatically once it exists.

## Book: chapters and sections

`book/ch01/_chapter.yaml`:

```yaml
code: ch01
number: "1"
title: { am: "የትራፊክ ህጎችና ደንቦች" }
description: { am: "…" }   # optional
sort: 10
isFree: false
licenceCategories: []      # chapters 6–10 are limited to their licences
```

Section file `book/ch01/1.1.1.md`:

```markdown
---
number: "1.1.1"            # unique; the parent "1.1" must exist too
title: { am: "የሚያስጠነቅቁ የመንገድ ዳር ምልክቶች" }
sort: 10
isFree: false              # optional; omit to inherit from the chapter
licenceCategories: []      # optional; [] = all
targetQuestions: 60        # optional coverage target override
---
The body, in the Markdown dialect below.
```

- The parent of a section comes from its number: the parent of `1.1.1` is `1.1`, and `1.1` has no parent inside chapter 1.
- **Translations of a section** go in a sibling file `1.1.1.om.md` (or `.ti.md`, `.en.md`). It has the same front matter `number` and its own `title: { om: "…" }`.
- **Imported translations are drafts.** Learners don't see a new or changed translation from these files until a reviewer sets it to **published** on the backoffice Translations page. Importing unchanged text again keeps its status.
- **Correct translations in these files, not only in the backoffice.** The files win: the next import puts the file's text back and makes it a draft again.
- **When the Amharic changes,** its translations are marked stale until someone corrects them, or saves them again to confirm they are still right.
- Use the agreed terms in `GLOSSARY.md`.

### Free and paid content

- **Reading.** A section is free when its own `isFree` is true. If `isFree` is not set, the chapter's `isFree` decides. At the time of writing (2026-12-23) no chapter is free; only sections **1.1 and 1.1.1** (warning signs) are, through their own front matter.
- **The teaser.** Everyone can read the **first paragraph of every section**, including locked ones. Write the first paragraph as a good summary of the section.
- **Questions.** A question is free when its topic, or the topic's parent, has `isFree: true`. At the time of writing only the **`signs.warning`** topic is free.
- Admins can change all of these flags in the backoffice.

## Markdown dialect (section bodies and explanations)

Only these elements are allowed. The importer rejects anything else.

| Element | Syntax |
|---|---|
| Headings | `##`, `###`, `####` (no `#`) |
| Paragraphs | Plain text, separated by a blank line |
| Bold, italic | `**…**`, `*…*` |
| Lists | `- …`, `1. …` |
| Tables | GFM pipe tables. A cell may contain `<br>` for a line break |
| Images | `![ምልክት 1](media:signs/1.1.1/1.png)`. The `media:` prefix means a media key |
| Notes | `> …`. `> **ማስታወሻ:** …` renders as a callout |
| Divider | `---` (not as the first line of the body) |

You cannot use raw HTML (except `<br>` inside a table cell), links, code blocks or footnotes.

Example table row: `| 1 | ![ምልክት 1](media:signs/1.1.1/1.png) | በመንገዱ ላይ ጠባብ ድልድይ ስለሚያጋጥምህ ተጠንቅቀህ አሽከርክር |`

## `traffic-signs.yaml`

```yaml
categories:
  - code: warning
    name: { am: "የሚያስጠነቅቁ ምልክቶች" }
    description: { am: "…" }
    sort: 10
    media: null              # optional media key for the category icon
signs:
  - code: w-01
    category: warning
    name: { am: "ጠባብ ድልድይ" }   # short name, 2–5 words
    description: { am: "…" }     # meaning, from the book table
    media: signs/1.1.1/1.png
    section: "1.1.1"             # the section that explains it
    sort: 10
```

## Questions: `questions/<section>.yaml`

```yaml
- code: q-1.1.1-001               # stable and unique; never reuse a code
  type: SINGLE_CHOICE             # SINGLE_CHOICE | TRUE_FALSE
  topic: signs.warning
  sections: ["1.1.1"]             # at least one; the first is the primary section
  difficulty: 1                   # 1 easy … 3 hard
  shuffleOptions: true
  media: signs/1.1.1/1.png        # optional question image
  status: published               # draft | in_review | published (default draft)
  sourceRef: "book:1.1.1 sign 1"  # the fact this question tests
  text: { am: "ይህ ምልክት ወደፊት ምን እንደሚያጋጥምህ ያሳውቃል?" }
  options:
    - { text: { am: "ጠባብ ድልድይ" }, correct: true }
    - { text: { am: "እየጠበበ የሚሄድ መንገድ" } }
    - { text: { am: "ተነሺ ድልድይ" } }
  explanation: { am: "… (📖 1.1.1)" }
```

The `(📖 1.1.1)` note is for editors: learners do not see it (they get a link to the lesson). Do not write section or table numbers anywhere else in the texts.

**Rules (the importer and the server both enforce them):**

1. **Exactly one** option has `correct: true`.
2. A question has between 2 and `maxOptions` options (cap 5).
3. **TRUE_FALSE** has exactly two options, `እውነት` and `ሀሰት`, with `shuffleOptions: false`.
4. Option texts are unique within a question.
5. The `topic` and every entry in `sections` must exist.
6. A **published** question must have an explanation.
7. Every media key must exist.
8. **`shuffleOptions: false`** whenever an option refers to other options by letter or as a group: `ሀ ና ለ`, `ሁሉም መልስ ናቸው`, `መልስ የለም`. Otherwise the letters would move and the option would point at the wrong answers. Put such options last.

### Write in our own words

- **All questions and explanations are written by us.** Never copy questions from trainer decks, past papers, other apps or websites. The decks may only help decide *which facts* are worth testing.
- Base each question on **one specific fact in a book section**. Record that fact in `sourceRef` (`fact:<section>-Fnn`, see below) and list the section in `sections`.
- Take **wrong options from neighbouring facts** in the same section: other sign meanings, other distances, other speed limits. They should be believable but clearly wrong according to the book.
- **Explanations** say *why* the answer is right, in our own words: summarize, don't paste the paragraph. End each explanation with the section, for example `(📖 1.1.1)`.
- Use clear, correct Amharic in the **gender-neutral voice** of our rewritten book: speak about "the driver" (አሽከርካሪው / አሽከርካሪዎች) or use the polite form (እርስዎ). Do not use "አንተ"/"አንቺ" forms.
- **Never write a question on a fact that is waiting for confirmation** (the "Please confirm" lists in `_handoff/content-chNN-review.md`). Mark it `[CONFIRM]` in the checklist instead.

### Fact checklists: `facts/<section>.md` (cover every concept)

Questions are written **against a checklist** of every testable fact in a section, so that nothing in the book is left untested. The importer does not read this folder; it is for authors and reviewers.

```markdown
---
section: "1.2.1"
---
# 1.2.1 የፍጥነት ገደብ: facts to test

- F01: Motorcycles: 30 km/h in town, 60 km/h outside town (Table 1.7).
- F02 [CONFIRM]: ... (no question until the user confirms it: ch01 review item 2)
- F03 [SKIP]: list of sub-sections only (navigation, nothing to test)
```

- One line per **testable point**: a rule, a number or limit, a sign's meaning, a definition, a part and its job, the order of a procedure. Split a table into one fact per row (or per cell for number tables such as speed limits).
- `[CONFIRM]` marks a fact we cannot test yet; `[SKIP]` marks text with nothing to test. Both say why.
- Each question cites the fact(s) it tests: `sourceRef: "fact:1.2.1-F01"` (several: `"fact:1.2.1-F01 fact:1.2.1-F04"`).
- **Done means covered:** every testable fact has at least one question. Key facts (limits, right of way, licence ages, penalties, signs that are easily confused) get two or three questions asked in different ways.
- Check with `python tools/question-coverage.py --prefix 1. --list` (from this folder). It lists uncovered facts, questions that cite a missing or `[CONFIRM]` fact, and questions with no `fact:` reference.
- Validate quickly with `node tools/validate-questions.js [sections…]`. It applies the importer's rules without Java, plus the voice and spelling checks.
- **Don't give the answer away by length:** `node tools/option-length-report.js` (add `--list <sections>` to see the offenders).
  - The correct option should be the single longest in at most about 30 % of a file's questions, and never 25 % or more longer than the next option.
  - Its length rank (1st/2nd/3rd/4th) should be roughly even per chapter.
  - To balance a question, lengthen wrong options with wrong detail of the same kind, or trim redundant words from the correct one. Never change which option is correct.

## Coverage

The backoffice **Coverage** report compares the number of published questions in each section with a target:

- The default target is `max(3, ceil(proseLength / 400))` + `max(tableRows, linkedSigns)`. `proseLength` is the number of characters of the Amharic body outside tables; table rows and the signs linked to the section are counted once (the larger of the two), because in the sign sections every table row is a sign. A section with no body and no linked signs has target 0.
- `targetQuestions` in the front matter overrides the default.
- Status: **red** below 50 % of the target, **amber** from 50 % up to but not including 100 %, **green** at 100 % or more.

The minimums are: every sign has at least one image question; every speed-limit cell, licence category and offence class is asked at least once; every section has at least 3 questions.

## Workflow: one part at a time

Work through the book in order, one section (a "part") per batch:

1. **OCR and normalise** the section text. Fix `ዐ` inside numbers (`25ዐ` → `250`), use `።` consistently, remove repeated sentences, and resolve "verify against scan" notes.
2. Write or update the **section `.md`** file, with a strong first paragraph (the teaser).
3. Add the **media** under `media/…` and reference them with `media:` keys.
4. Add or update the **signs** in `traffic-signs.yaml`.
5. Write **questions** in `questions/<section>.yaml` until the section's Coverage is green.
6. Write the **explanations**.
7. An **Amharic reviewer** approves the part. Keep questions at `status: in_review` until then.
8. Set `status: published`.
9. Run a **dry run**, fix every reported error, then **import**.
10. **Publish a release** in the backoffice (Content → Releases → Publish). The apps download the new pack.

## Validate, import and export

Run the commands from `zey-drive-be/` after building with `./mvnw -o package -DskipTests`.

Set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and every variable listed in `.env.example` (unused ones can be empty).

```bash
# 1. Dry run: validates everything and writes nothing
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.import.path=../zey-drive-content --content.import.dry-run=true

# 2. Import (one transaction: everything or nothing). If the dry run listed EDITED items (changed in the
#    backoffice since the files last wrote them), the import refuses until you add
#    --content.import.backoffice-edits=keep (skip those items) or =replace (overwrite them with the files).
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.import.path=../zey-drive-content

# 3. Export the bundled pack for the mobile app (pack-am.json + media/)
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.export-pack=../zey-drive-content/dist
```

`dist/` is generated (do not edit it). The pack `version` is the latest published release, or 0 when nothing was released yet, so **publish a release first**, then export. To bundle it into the app, run from `zey-drive-mobile/`: `node scripts/sync-content-pack.js --pack ../zey-drive-content/dist/pack-am.json --media-dir ../zey-drive-content/dist/media`.

- Warnings (e.g. a topic lists a section that is not imported yet) do not stop the import.
- Errors print as `file :: code :: reason`, for example `ERROR questions/1.1.1.yaml :: q-1.1.1-004 :: exactly one option must be correct, got 2`. The process exits with code 1 and **nothing is imported**.
- **Backoffice alternative.** Zip this folder and upload it with `POST /api/v1/admin/content/import` (multipart field `file`, plus `dryRun=true|false`). Then publish a pack with `POST /api/v1/admin/content/releases`.

## Images: always optimize before importing

Every image ends up on learners' phones, either bundled in the app or downloaded over mobile data. Scans and crops from `materials/` are around 1,250 px and 750 KB each, which is far too big.

```
python tools/optimize-media.py        # resizes to at most 384 px, palette PNG; same file names
```

This took the 53 warning signs from 43.9 MB down to 0.3 MB with no visible loss. It is safe to run repeatedly; the originals stay in `materials/`. Use `--max 768` for detailed diagrams that need zooming.

## Figures: link them now, add the real image later

Diagrams and photos in the book (not traffic signs) follow one fixed pattern, so the text can be finished before the pictures are drawn.

1. **Key = the figure's ID.** Each picture in the printed book has an ID in the "Pictures" table of its transcription (`materials/transcribed/*.md`). `FIG-3.1-06` becomes `media/figures/3.1/06.png`, `FIG-3.5-02` becomes `media/figures/3.5/02.png`. Use PNG for flat diagrams. Photographs and paintings may be JPEG (`FIG-1.1.4-05` is `media/figures/1.1.4/05.jpg`): PNG makes them patchy or three times bigger. Put the extension you use in the link.
2. **Link it where the print has it**, on its own line, with a short Amharic caption and no printed figure number:
   `![የተሽከርካሪ ቻንሲና የኃይል አስተላላፊ ክፍሎች](media:figures/3.1/06.png)`
   Text near a missing picture should still explain it in words, so the section works without it.
3. **No image yet?** Run `python tools/figures.py`. It creates a grey "ምስሉ በቅርቡ ይጨመራል" placeholder (caption + key printed on it) for every linked figure whose file is missing, and rewrites `FIGURES.md`, the list of figures with their status (⏳ placeholder / ✅ done). Import as usual; the app shows the placeholder.
4. **Adding the real image later:** save it as PNG over the same path (replacing the placeholder), then
   ```
   python tools/optimize-media.py media/figures   # max 768 px for figures
   python tools/figures.py                        # FIGURES.md now shows it as done
   ```
   import, and publish a release. The section text does not change. Phones download the new file because its checksum changed.

`python tools/figures.py --check` writes nothing and fails if a linked figure file is missing. Labels that a redrawn image no longer carries (for example a numbered diagram) must be given in the text, e.g. a numbered legend under the image.

## Release rule: bundle from the backend the app talks to

The pack and sync events refer to **database ids** (questionId, sectionId, …). Before building a store release of the mobile app:

1. Import the content into the **production** backend and publish a release there.
2. Bundle **that** release: `node scripts/sync-content-pack.js --api https://<prod-api>/api --lang am`.

A pack exported from a local or dev database has ids that won't match production, so offline answers would be rejected when they sync. For local development, bundling a local export is fine.
