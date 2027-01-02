# Zey Drive: shared technical contract (v1)

This contract is the single source of truth for **backend**, **mobile** and **web** while they are built in parallel. If you change it, edit this file and note the change in your `_handoff/*.md`.

Background is in `IMPLEMENTATION_PLAN.md`; that file explains *why*, this one fixes *what*.

## 0. Ground rules for all work

- **Never run `git commit`, `git push`, `git reset`, `git checkout -- …` or `git clean`.** Leave every change uncommitted. A full backup is at `_backup/pre-phase0-2026-12-11.tgz`.
- **Keep the user's uncommitted work.** In the backend that is the SMS providers (`module/auth/sms/*`) and verify.et docs. In mobile it is the `reading-material` screens and components, `assets/book-assets/` and `src/config/reading-material/`.
- **Brand:** display name **"Zey Drive"** (Amharic **"ዜይ ድራይቭ"**). **Do not change** store identifiers: the iOS bundle id and the Android package, both `com.zeydrive.app` (Android renamed from `com.ethiodrive.app` on 2026-12-17 before the first Play upload; iOS on 2026-12-21 before any App Store Connect app existed), EAS project id, Sentry org. Keep the Java package `com.habeshadrive.theorytest`; renaming it is churn with no user value.
- **Languages:** `am` (source and default), `om` (Afaan Oromoo), `ti` (Tigrinya), `en`. Remove `so` and `ar` and all RTL code paths. Show language names in their own script (አማርኛ, Afaan Oromoo, ትግርኛ, English), **never flags**.
- **Currency:** ETB, amounts in santim (`amountMinor`).
- **Payments:** ArifPay is the only online channel. Manual transfer plus verify.et stays as a fallback. Chapa code may stay but is inactive.
- **No secrets in code.** Use `${ENV_VAR}` with **no default value** for every key or password.

## 1. Content language resolution (backend)

- Public endpoints take `?lang=xx`, then the `Accept-Language` header, then the user's preference, then `am`.
- They return **resolved plain strings**, never translation maps.
- When the requested language is missing for an item, they return the Amharic text and add `"fallback": true` to that object.

## 2. Content source format (authoring and import)

Content is written as files in `c:/PROJECT/ZEY DRIVE/zey-drive-content/` and imported idempotently into the database. The import **upserts by `code` / `number`** and never deletes; removal is done with `active: false`.

```
zey-drive-content/
  README.md                     # how to author, validate and import
  settings.yaml                 # maxOptions (default 4, cap 5), freeMockTests (1), lease defaults
  licence-categories.yaml       # code, name{am,..}, description{..}, sort, isDefault
  topics.yaml                   # topic tree (two levels)
  book/
    ch01/_chapter.yaml          # code: ch01, number: "1", title{am}, sort, isFree, licenceCategories: []
    ch01/1.1.1.md               # one file per section (any depth), front matter + body
  questions/
    1.1.1.yaml                  # questions whose primary section is 1.1.1
  traffic-signs.yaml            # sign categories + signs (code, name, description, media, section)
  media/                        # images referenced as media keys, e.g. signs/1.1.1/1.png
```

**Section file, `book/ch01/1.1.1.md`:**
```markdown
---
number: "1.1.1"            # unique; the parent is derived ("1.1"), so create 1.1 too
title: { am: "የሚያስጠነቅቁ የመንገድ ዳር ምልክቶች" }
sort: 10
isFree: false              # optional; inherits from the chapter
licenceCategories: []      # empty = all
---
Body in the restricted Markdown dialect (§2.1). Amharic body = this file.
Other languages go in sibling files named 1.1.1.om.md and so on, with the same front matter number.
```

**`topics.yaml`:**
```yaml
- code: signs                     # level 1
  name: { am: "የትራፊክ ምልክቶች" }
  sort: 10
  isFree: true
  icon: signpost                  # lucide icon name
  licenceCategories: []
  children:
    - code: signs.warning
      name: { am: "የሚያስጠነቅቁ ምልክቶች" }
      sections: ["1.1.1"]         # book sections this topic covers (category_sections)
      sort: 10
```

**`questions/1.1.1.yaml`:**
```yaml
- code: q-1.1.1-001               # stable, unique
  type: SINGLE_CHOICE             # SINGLE_CHOICE | TRUE_FALSE
  topic: signs.warning            # level-2 topic code (level-1 is allowed too)
  sections: ["1.1.1"]             # at least one
  difficulty: 1                   # 1..3
  shuffleOptions: true            # false when an option refers to others (ሀ ና ለ, ሁሉም, መልስ የለም)
  media: signs/1.1.1/1.png        # optional question image
  status: published               # draft | in_review | published (default draft)
  text: { am: "ይህ ምልክት ምን ያመለክታል?" }
  options:                        # 2..maxOptions; TRUE_FALSE = exactly 2 (እውነት, ሀሰት)
    - { text: { am: "ጠባብ ድልድይ" }, correct: true }
    - { text: { am: "..." } }
  explanation: { am: "..." }      # required when published
```

**Validation:** the importer and the server both enforce these rules.
- Exactly one correct option.
- Option count is between 2 and `maxOptions`; TRUE_FALSE has exactly 2.
- Option text is unique within a question. Options that are only a picture have no text: the database stores `—` for them, and every API and the pack give an empty text.
- `topic` and `sections` exist.
- A published question has an explanation.
- Media files exist.

On failure the importer reports **file plus question code plus reason** and imports nothing.

*(BE-2, as built)* Further rules:
- `text.am` is required, and each option needs `text.am` or `media`.
- Option uniqueness is checked per language, ignoring case and extra spaces.
- `difficulty` is 1..3. TRUE_FALSE always stores `shuffleOptions: false`.
- Unknown language codes are rejected.
- Section numbers must be **quoted** strings in YAML (`"1.1"`), otherwise they are rejected.
- A topic that lists a section not imported yet produces a warning, not an error.
- Section bodies and explanations are checked against §2.1. A `media:` key must exist in `media/` or the DB.
- Exit codes: 0 OK, 1 validation errors (`ERROR file :: code :: reason`), 2 crash.
- The same rules run for admin saves, which return 400 `CONTENT_VALIDATION` with `details:[{file, code, reason}]`.

### 2.1 Restricted Markdown dialect, used for section bodies and explanations

| Element | Syntax |
|---|---|
| Headings | `##`, `###`, `####` |
| Paragraphs | Plain text |
| Bold, italic | `**…**`, `*…*` |
| Lists | `- …`, `1. …` |
| Tables | GFM pipe tables; a cell may contain `<br>` |
| Images | `![alt](media:signs/1.1.1/1.png)`. The `media:` prefix means a media key |
| Notes | `> …`; `> **ማስታወሻ:** …` renders as a callout |
| Divider | `---` (not as the first line) |

Nothing else is allowed: no raw HTML except `<br>` inside table cells. *(BE-2)* Links, code blocks/fences, `#` (h1) and images that are not `media:` are rejected too. The **teaser** is the body's first plain paragraph (headings, tables, dividers and image-only lines are skipped).

## 3. Database essentials (backend, new clean baseline)

- **Text lives in translation tables.** Each translatable entity has `<entity>_translations(id, <entity>_id FK CASCADE, language_id FK, …fields, status, source_hash, created_at, updated_at, UNIQUE(<entity>_id, language_id))`. This applies to licence_categories, categories (topics), books, book_sections, questions, options, explanations, tips, traffic_sign_categories, traffic_signs and subscription_packages.
- `languages(code VARCHAR(10), name, native_name, is_source, is_ui_enabled, is_content_enabled, sort_order)`.
- `categories` are the topics: `code UNIQUE`, `parent_id`, `sort_order`, `is_free`, `icon`, `active`, plus a `category_licence_categories` join and `category_sections`.
- `books(code, number, sort_order, is_free, active)` + `book_licence_categories`.
- `book_sections(book_id, parent_id, number UNIQUE, sort_order, is_free NULL = inherit, active)` + `book_section_licence_categories`.
- `questions(code UNIQUE, category_id, question_type, difficulty, shuffle_options, status, media_asset_id, source_ref, active)`, plus `question_sections` and `options(question_id, position, is_correct, media_asset_id)`.
- `media_assets(key UNIQUE, mime, width, height, sha256, size_bytes)`, stored in R2 or local storage.
- `mock_test_configs(licence_category_id, total_questions, duration_minutes, pass_mark, topic_weights JSONB, avoid_recent_sessions, active)`.
- `content_releases(version, lang, published_at, sha256, size_bytes, storage_key)`.
- `devices`, `entitlement_leases`, `sync_events(client_event_id UNIQUE)`.
- `subscription_packages`: the existing table with `+sort_order, badge, available_from, available_until, max_devices, offline_lease_days`, `−with_translation`, `−UNIQUE(jurisdiction_id, period)`, currency ETB.
- `system_config` keys: `question.max_options`, `free.mock_tests`, `lease.default_days`, `lease.lifetime_days`, `device.default_max`.
- **Free rules:** a question is free when its topic, or the topic's parent, `is_free`. A section is free when its own `is_free`, or failing that its book's `is_free`, is true.
- **Seed:**
  - Reading: free sections are set in the content files. At the time of writing (2026-12-23) only sections 1.1 and 1.1.1 (warning signs) are free; every section's first paragraph is shown as a teaser to everyone.
  - Questions: at the time of writing only the `signs.warning` topic is free.
  - Admins can change both.

### 3.1 As built by BE-1 (added 2026-12-11; details in `_handoff/BE-1.md`)

- **`fallback`** appears on a public object only when it is `true`; otherwise the key is omitted. A requested language that is not `is_content_enabled` resolves to `am` without `fallback`.
- **Language objects** (public and admin): `{id, code, name, nativeName, displayName (= nativeName, deprecated), isSource, isUiEnabled, isContentEnabled, sortOrder}`. There is no `flagUrl` and no `direction`.
- **Admin translation API** (ADMIN role). `{entity}` ∈ `questions, options, explanations, tips, categories, licence-categories, traffic-sign-categories, traffic-signs, books, book-sections, subscription-packages`:
  - `GET /api/v1/admin/{entity}/{id}/translations` → `[{lang, languageId, nativeName, isSource, isContentEnabled, exists, status, isStale, fields:{…}, updatedAt}]`
  - `GET|PUT|DELETE /api/v1/admin/{entity}/{id}/translations/{lang}` (PUT body `{status?, fields:{…}}`; `am` cannot be deleted)
  - `PUT /api/v1/admin/{entity}/{id}/translations` with body `{"am":{…},"om":{…,"status":"draft"}}`
  - `GET /api/v1/admin/translations/coverage` → `{languages:[…], entities:[{entity,total,byLanguage:{code:{translated,published,stale,missing,percentPublished}}}]}`
- **Translation field names:**
  - questions `question`; options `text`; explanations `text`; tips `content`;
  - categories, licence-categories and traffic-sign-categories: `name`, `description`;
  - traffic-signs: `name` (optional), `description`;
  - books: `title`, `description`; book-sections: `title`, `bodyMd`;
  - subscription-packages: `name`, `description`, `featuresMd`.
  - Admin create/update DTOs accept the same `translations` map. Their legacy single fields (`name`, `question`, `text`, `tip`) write the `am` row.
- **Staleness:** `source_hash` = sha256 of the `am` row's fields in the order above, joined with U+001F (NULL becomes ""). A non-`am` row is stale when its hash differs from the current `am` row.
- **Visibility:**
  - Public endpoints serve only `questions.status = 'published'`.
  - Admin-created questions default to `published`; the importer may create `draft`.
  - Non-`am` translations are served only when `status = 'published'`.
  - The importer stores a new or changed non-`am` translation as `draft`; unchanged text keeps its status. Text saved in the backoffice is `published` unless a status is sent.
  - `source_hash` moves to the current `am` text only when the translation's text changes or a status is sent, so an import cannot hide a stale translation.
  - `QuestionAdmin` has `explanationId`, for `/admin/explanations/{id}/translations`.
- **Licence category codes:** `MOTO, AUTO (default), TAXI1, TAXI2, PUBLIC1, PUBLIC2, DRY1, DRY2, LIQUID1, LIQUID2`.
- **Offline tables:**
  - `devices(id BIGSERIAL, user_id, device_uuid UUID, platform, model, app_version, first_seen, last_seen, revoked_at, UNIQUE(user_id, device_uuid))`.
  - `mock_tests` has `config_id`, `question_ids JSONB` (drawn order), `option_order JSONB` (`{"<questionId>":[optionId,…]}`), `client_event_id UNIQUE`, `device_id`.
  - `revision_attempts` has `client_event_id UNIQUE`, `device_id`, `occurred_at`.
  - `reading_progress` and `section_bookmarks` exist for the reader.
- ~~Legacy kept~~ *(BE-2: removed in `V3__content_v2.sql`)*:
  - `licence_category_questions` is dropped; licence scope is by topic (§3.2);
  - `assets` JSONB is dropped from questions, options, explanations and traffic signs/categories (tips keep it). Media is `media_asset_id` only.

### 3.2 As built by BE-2 (added 2026-12-11; details and the full API reference in `_handoff/BE-2.md`)

- **Licence scope:**
  - A topic is available for licence L when (its own list is empty or contains L) **and** (it has no parent, or the parent's list is empty or contains L). A question follows its topic.
  - A section is available when its own list **and** its book's list allow L.
- **"All" (code `ALL`):** turns the licence filter off everywhere: topics, handbook, question counts, practice and mock tests cover the whole bank, vehicle-specific topics included *(2026-12-25)*. Server: `LicenceCategoryRepository.contentFilter` and `QuestionRepository.AVAILABLE_TOPICS_SQL`; app: `useActiveLicenceCategory` (`lcId` null).
- **Locked reading:** `locked` = section not free **and** the caller is neither premium nor staff (ADMIN/DATA_ENTRY). A locked `bodyMd` is the teaser only.
- **Coverage target:** `targetQuestions` override, else 0 when there is no body and no signs, else `max(3, ceil(proseLength/400)) + max(tableRows, linkedSigns)`. `proseLength` is the length of the Amharic body without table lines. Status: green ≥ target, amber ≥ 50 %, red below.
- **Response wrapping:** every JSON endpoint (public, admin, manifest) is wrapped as `{success, data, message, error}`. Pages are `{content, page:{number,size,totalElements,totalPages}}`.
- **Admin content API:** base `/api/v1/admin/content/**` (topics, books, sections, questions, traffic signs, media, settings, markdown/validate, coverage, releases, import). Texts are language maps; DELETE deactivates.
- **Public content API:** base `/api/v1/content/**` (topics, books, books/{idOrCode}, sections/{idOrNumber}, traffic-signs, licence-categories, settings). The legacy `/api/v1/categories`, tips and revision endpoints are gone.
- **Storage:** `STORAGE_PROVIDER=local|r2` (default local). Local files are served at `/media/**`. Pack key: `packs/{lang}/{version}.json.gz`. Media key: `media/{key}`.

### 3.3 Lesson numbers *(2026-12-25)*

- `number` of a section ("1.1.2.3") is an **internal key** (file names, media folders, import, `sourceRef`, back office). It follows the official book, so learners never see it.
- Learners see **"Chapter {book number} · Lesson {n}"**. `n` is the section's place in its chapter's reading order: depth first, siblings by `sort` then `number`, sections whose parent is not live last. It counts every live section, whatever the licence category, so a lesson has the same number for everyone.
- *(2026-12-28)* A chapter's contents list (website and app) shows each main topic (a section without a live parent) as a heading that folds, without a number: its own text is the first lesson below it, labelled "Introduction", so no number is missing. A main topic without sub-topics is one plain lesson. The topic read last starts open, else the first one with sub-topics.
- Computed, not stored, in two places that must agree: server `LessonNumbers` (test `LessonNumbersTest`), app `computeSectionOrder` + `lessonSql` (test `lessonNumbers.test.ts`, same example). Packs do not carry it. Adding or moving a section renumbers the later lessons of that chapter.
- API: `lesson` on section nodes, sections and previous/next; `section` on signs and `sections` on practice answers and mock results are `{id, bookNumber, lesson}`. `sectionNumber(s)` stay for older clients.
- The source note at the end of an explanation ("(📖 1.1.1)") stays in the content files for editors; the API and the packs leave it out. Handbook texts must not quote section or table numbers.

## 4. Content pack (offline)

- `GET /api/v1/content/manifest?lang=am` (public, ETag/304):
  ```json
  { "version": 42, "lang": "am", "packUrl": "https://…/packs/am/42.json.gz", "sha256": "…", "size": 123456,
    "mediaBaseUrl": "https://…/media/", "media": [ { "key": "signs/1.1.1/1.png", "sha256": "…", "size": 4567 } ],
    "minAppVersion": "1.0.0" }
  ```
  *(BE-2)* Also returns `publishedAt`. ETag = `"<lang>-<version>"`. The manifest returns 404 before the first release. A language without its own release falls back to the latest `am` release. `packUrl` is `{STORAGE_PUBLIC_BASE_URL}/packs/{lang}/{version}.json.gz` with R2+CDN, otherwise the backend URL `/api/v1/content/packs/{lang}/{version}`.
- `GET /api/v1/content/packs/{lang}/{version}` serves the gzip itself when no CDN is configured.
- `POST /api/v1/admin/content/releases` (admin) builds packs for every `is_content_enabled` language with a new version, then uploads and records them.
- **Pack JSON** (gzipped). Every text field is already resolved to the pack language, with an Amharic fallback:
```json
{ "formatVersion": 1, "version": 42, "lang": "am", "generatedAt": "ISO",
  "settings": { "maxOptions": 4, "freeMockTests": 1 },
  "licenceCategories": [ { "id": 1, "code": "AUTO", "name": "", "description": "", "sort": 10, "isDefault": true } ],
  "topics":   [ { "id": 1, "code": "signs", "parentId": null, "name": "", "description": "", "icon": "signpost", "sort": 10, "isFree": true, "licenceCategoryIds": [] } ],
  "books":    [ { "id": 1, "code": "ch01", "number": "1", "title": "", "sort": 10, "isFree": false, "licenceCategoryIds": [] } ],
  "sections": [ { "id": 1, "bookId": 1, "parentId": null, "number": "1.1", "title": "", "bodyMd": "", "sort": 10, "isFree": false, "licenceCategoryIds": [] } ],
  "questions":[ { "id": 1, "code": "q-1.1.1-001", "topicId": 2, "type": "SINGLE_CHOICE", "difficulty": 1, "shuffleOptions": true, "mediaKey": null,
                  "text": "", "explanation": "", "sectionIds": [3], "isFree": true } ],
  "options":  [ { "id": 1, "questionId": 1, "position": 1, "text": "", "isCorrect": true, "mediaKey": null } ],
  "trafficSignCategories": [ { "id": 1, "code": "warning", "name": "", "description": "", "sort": 10, "mediaKey": null } ],
  "trafficSigns": [ { "id": 1, "categoryId": 1, "code": "w-01", "name": "", "description": "", "mediaKey": "signs/1.1.1/1.png", "sectionId": 3, "sort": 10 } ],
  "mockTestConfigs": [ { "id": 1, "licenceCategoryId": 1, "totalQuestions": 50, "durationMinutes": 30, "passMark": 37, "topicWeights": { "1": 40, "6": 10 }, "avoidRecentSessions": 2 } ] }
```
- *(BE-2)* The pack holds only live content:
  - active, available topics and books;
  - active sections;
  - `published` + active questions whose topic is live;
  - non-deleted options and active signs;
  - active mock configs.

  `topics[].isFree` is the effective value (own or parent). Export for bundling: `java -jar … --spring.profiles.active=import --content.export-pack=<dir>` writes plain `pack-am.json` + `media/` (version = latest release, else 0).
- `sections[].isFree` is already resolved, including inheritance. **The pack holds full bodies for every section.** The app enforces the lease and shows only the teaser, which is the first paragraph, for locked sections.
- Mobile ships a bundled pack at `assets/content/pack-am.json` (a gzip or plain JSON copy) plus `assets/content/media/…`.
  - **Mobile details (M-2):**
    - The bundled copy is plain JSON. It is replaced by `node scripts/sync-content-pack.js --api <base> --lang am`, which also regenerates the bundled-media index.
    - Media keys are opaque strings: the bundled sample uses `.webp` keys, and a real export may use any extension.
    - The manifest `media[].sha256` is compared with the bundled file's sha256, so only changed media are downloaded.
    - Downloads are Wi-Fi only by default; the Downloads screen can override this.
    - A manifest with a higher `minAppVersion` than the app is not installed.

## 5. Mock-test random draw. Both implementations must match this algorithm exactly.

Inputs: config, the licence category id, the bank (published and active questions whose topic is available for that licence category), and `recentIds`, the question ids from the user's last `avoidRecentSessions` mock tests.

1. Weights: if `topicWeights` is empty, weight each level-1 topic by its count of eligible questions. A question belongs to its level-1 topic (its own topic, or that topic's parent).
2. Quotas: `quota_t = floor(total * w_t / Σw)`. Hand the remainder out by largest fractional part, breaking ties by topic sort order. Cap each quota at the topic's available count, then hand any shortfall to topics that still have spare questions, in the same order.
3. Within each topic, shuffle (Fisher–Yates, seeded by `crypto.getRandomValues` / `SecureRandom`). Take questions not in `recentIds` first, then recent ones if more are needed.
4. Shuffle the combined list. Shuffle the options for each question unless `shuffleOptions` is false or the type is `TRUE_FALSE`.
5. Record `questionIds[]` and `optionOrder{questionId: [optionIds]}` in the session.

Grading: score = number of correct answers; `passed = score >= passMark`; an unanswered question counts as wrong.

**Draw details (decided by M-2, 2026-12-11; the backend must match):**
- **Topic order** means level-1 topic `sort` ascending, then id ascending.
- `topicWeights` keys are level-1 topic ids (as strings). With a non-empty map, a topic that is missing from it, or has a weight ≤ 0, gets weight 0. Weight-0 topics get no quota and are used only for shortfall, after every weighted topic is full.
- **Remainder:** after flooring, hand out one extra question per topic, by largest fractional part (`exact − floor`), ties by topic order.
- **Shortfall:** after capping, hand it out **one question at a time, round-robin**, first over weighted topics in remainder order (fraction desc, then topic order), then over weight-0 topics in topic order.
- **Small bank:** if the bank has fewer questions than `totalQuestions`, the test is shorter, and the pass mark scales to `ceil(passMark × drawn / totalQuestions)`. The session stores the scaled value. `MOCK_TEST_COMPLETED.questionIds` carries the drawn list, so the server re-grades against `ceil(passMark × questionIds.length / totalQuestions)`.
- **Config choice:** a licence category without its own `mock_test_configs` row uses the default licence category's config; if that has none either, the first active one by category order. Since V14 every category has its own, with weights that add up to 50.
- **Bank:** a question is available to a licence category when its topic **and** that topic's parent are both available (an empty licence list means all categories).
- **Free mock count:** on mobile, a free test counts as used when it is **started**, not when it is finished.
- The reference implementation and its tests are `zey-drive-mobile/src/offline/mockDraw.ts` and `src/__tests__/mockDraw.test.ts`.
- *(BE-2)* The server port is `MockDrawService` (with `MockDrawServiceTest`, which includes the mobile cases).
  - It uses the same double-precision fractions as JS.
  - With a **non-empty** `topicWeights` map, all weights ≤ 0 means everything is shortfall, handed out round-robin in topic order.
  - The draw iterates topics by id for picking, as mobile does.
  - The bank only holds questions with ≥ 2 options and exactly one correct.
- *(BE-2)* `recentIds` come from the user's last `avoidRecentSessions` mock tests across all licence categories.
- *(BE-2)* Online sessions store the scaled pass mark (`ceil(passMark × drawn / totalQuestions)`, clamped to 1..drawn), like sync.

## 6. Lease (offline entitlement)

- `POST /api/v1/license/lease` (auth). Body: `{ deviceId, platform, model, appVersion, reclaim? }`. Response: `{ token, keyId, serverTime, leaseUntil, premium }`. *(BE-3: `reclaim`, `leaseUntil` and `premium` added.)*
- The token is a compact **JWS, alg `EdDSA` (Ed25519)**, `kid` = keyId, with this payload:
```json
{ "sub": "user-uuid", "did": "device-uuid", "premium": true,
  "ent": [ { "pkg": "6_MONTH", "exp": "2027-06-11T00:00:00Z" } ],
  "free": { "topicIds": [1], "bookIds": [2], "mockTests": 1, "mockTestsUsed": 0 },
  "iat": 1765440000, "lease_until": 1766649600, "srv_time": 1765440000, "jti": "uuid" }
```
- *(BE-3)* The JWS header is exactly `{"alg":"EdDSA","kid":…,"typ":"JWT"}`. `ent[].exp` is `null` for LIFETIME. `ent[].lc` (licence-category codes) appears only when the package is scoped. `jti` is the lease id. Verify the signature over the received `header.payload` bytes **before** parsing them. The test vector is in `_handoff/BE-3.md`.
- `lease_until` = min(entitlement expiry, now + the package's `offline_lease_days`, or else `lease.default_days` = 14; `lease.lifetime_days` = 60 for LIFETIME). With no entitlement, `premium` = false and `lease_until` = now + 30 days, so the free tier works offline.
- **Device limit:** each lease call upserts the `devices` row. If the user's active devices exceed `max_devices` (package, then `device.default_max` = 2), the least-recently-seen device is revoked. A revoked device receives `403 DEVICE_REVOKED` on its next lease call. *(BE-3)* The limit applies only while premium, and the current device is never the one revoked. `error.details` is `DEVICE_LIMIT` or `ADMIN`. After a user action, the client may resend with `reclaim: true` to take the seat back (this revokes another device). Reclaim is refused for `ADMIN`.
  - *(2026-12-23)* **Reclaim cap:** an account may reclaim a seat at most `device.reclaims_per_30_days` times (default 3, migration V10, table `device_reclaims`) in any 30 days. Past the cap, reclaim answers `403 DEVICE_REVOKED` with `error.details` = `RECLAIM_LIMIT`.
  - Device changes for one user are serialised with a transaction lock, so two phones that sign in at the same moment cannot both pass the limit.
  - **App on DEVICE_REVOKED:** the app deletes its stored lease, so it runs as free tier straight away. It still pushes its queued events and pulls, and it does not schedule a retry. The app does not send `reclaim` yet.
- `GET /api/v1/license/public-keys` returns `[{ keyId, alg: "EdDSA", publicKey: "<base64url raw 32 bytes>" }]`. Mobile also bundles the current key in `src/config/license.ts`.
- **Key configuration:** `LICENSE_SIGNING_PRIVATE_KEY` (base64 PKCS#8) and `LICENSE_SIGNING_KEY_ID`. In any profile except `prod`/`production` (where boot fails without the key), if they are missing, generate a key pair, write it to `./.dev-license-key` (gitignored) and log the public key.
- **Client checks:** the signature is valid, `did` matches, `now <= lease_until`, and the clock is not more than 24 h behind the stored `max(seen srv_time, last local time)`. If any check fails, the app runs as free tier.
- **Mobile details (decided by M-2):**
  - The token may arrive raw or wrapped in the usual `ApiResponse.data`; the client accepts both, and the same holds for every endpoint in §4, §6, §7 and §8.
  - `kid` is required whenever more than one key is published.
  - Keys fetched from `/license/public-keys` are trusted only over https, except in dev builds.
  - An authoritative `serverTime` from `/license/lease`, `/sync/push` or `/sync/pull` **replaces** the stored max-seen time, so a clock that was once wrong in the forward direction recovers after the next sync.
  - `403 DEVICE_REVOKED` is read from `error.code`, `code` or `message`.

## 7. Sync

- `POST /api/v1/sync/push` (auth, gzip accepted):
```json
{ "deviceId": "uuid", "events": [ { "id": "uuid", "type": "PRACTICE_ATTEMPT", "occurredAt": "ISO", "payload": { } } ] }
```
- Event types and payloads:

| Type | Payload |
|---|---|
| `PRACTICE_ATTEMPT` | `{ questionId, selectedOptionId, isCorrect, timeMs, sessionId, topicId }` |
| `MOCK_TEST_COMPLETED` | `{ sessionId, licenceCategoryId, configId, startedAt, durationSec, questionIds: [], answers: [ { questionId, selectedOptionId } ] }`. **The server grades it again** |
| `READING_PROGRESS` | `{ sectionId, progress: 0..1, completed }` |
| `FLAG_SET` | `{ questionId, flagged }` |
| `BOOKMARK_SET` | `{ sectionId, bookmarked }` |

- Response: `{ "accepted": ["uuid"], "rejected": [ { "id": "uuid", "reason": "UNKNOWN_QUESTION" } ], "failed": [ { "id", "reason": "RETRY_LATER" } ], "serverTime": "ISO", "lease": { token, keyId, serverTime, leaseUntil, premium }, "deviceRevoked"?: true }`. An event already seen is **accepted** (idempotent).
- *(BE-3)* The outbox drops `accepted` and `rejected` events and keeps `failed` ones for a retry. Rejection reasons: `INVALID_ID, DUPLICATE_ID, UNKNOWN_TYPE, INVALID_OCCURRED_AT, INVALID_PAYLOAD, UNKNOWN_QUESTION, UNKNOWN_OPTION, UNKNOWN_SECTION, UNKNOWN_CONFIG, UNKNOWN_LICENCE_CATEGORY`, and *(2026-12-23)* `MOCK_TOO_SHORT` (fewer questions than min(the config's count, the live bank for that licence category)) and `FREE_USAGE_EXCEEDED` (the user was not Premium at `occurredAt` and has no free mock test left). A push holds at most 500 events (otherwise `400 BATCH_TOO_LARGE`). `deviceRevoked: true` (with no `lease`) has the same meaning as `403 DEVICE_REVOKED`. The server ignores the client's `isCorrect`. READING_PROGRESS, FLAG_SET and BOOKMARK_SET are last-write-wins by `occurredAt`.
- `GET /api/v1/sync/pull?since=ISO&deviceId=uuid` returns `{ serverTime, flags: [ { questionId, flagged, updatedAt } ], bookmarks: [ { sectionId, bookmarked, updatedAt } ], readingProgress: [ { sectionId, progress, completed, updatedAt } ], mockTests: [ { sessionId, id, licenceCategoryId, score, passed, total, passMark, completedAt } ] }`. *(BE-3)* `flagged:false` and `bookmarked:false` mean "removed" (from tombstones). Send `serverTime` back as the next `since`.
- **Mobile behaviour (decided by M-2):**
  - Events are pushed oldest first, at most 25 batches of 200 per run.
  - Both accepted and rejected ids are deleted from the outbox. A batch the server answers without listing any of its ids stops the run.
  - *(2026-12-23)* Events the server answers as `failed` count one attempt each and are sent after the others (`attempts`, then age). They are not resent in the same run, and are dropped after 50 server failures. A network error does not count as an attempt.
  - A mock result and its `MOCK_TEST_COMPLETED` event are written in one local transaction, so a crash cannot keep one without the other.
  - `READING_PROGRESS` is queued only when progress grows by ≥ 0.25 or the section becomes completed.
  - Mock answers are stored locally as attempts but are **not** sent as `PRACTICE_ATTEMPT`; the server learns them from `MOCK_TEST_COMPLETED`.
  - The first `/sync/pull` uses `since=1970-01-01T00:00:00Z`.
  - `mockTests` from pull are kept only for history.
- **Guest access is off by default (2026-12-15, `AUTH_GUEST_ENABLED=false`).** Signing in is required. A phone already on a guest account is sent to sign-in, and signing in upgrades that account. The offline guest path below applies only when guest access is on.
- **Offline first launch (decided by M-2):**
  - If `POST /auth/guest` cannot be reached, the app runs as a local guest (`userId = "local:<uuid>"`) and does not call sync or lease.
  - Once online it creates the server guest, then pushes the outbox under that account. Events are therefore never lost, but their `occurredAt` can be days before the account's `created_at`.
- The server **also exposes online endpoints** for the web app, with the same semantics:
  - `POST /api/v1/practice/answer` returns `{ isCorrect, correctOptionId, explanation }`.
  - `POST /api/v1/mock-tests/start` returns the drawn session. It is gated: the free mock count, or premium.
  - `POST /api/v1/mock-tests/{sessionId}/submit`.
  - *(BE-2)* Also available:
    - `GET /mock-tests/eligibility`, `GET /mock-tests/{id}`, `GET /mock-tests/{id}/results`, `POST /mock-tests/{id}/abandon`, `GET /mock-tests` (history);
    - `GET /practice/topics/{topicId}/questions`, `GET /practice/progress`;
    - `GET|POST|DELETE /flags[/{questionId}]`. An online un-flag writes a `sync_tombstones` row, so pull propagates it.

    Shapes are in `_handoff/BE-2.md`.

## 8. Billing (keep the existing `/api/v1/billing/*` contract and extend it)

- Packages: `GET /api/v1/subscription-packages?lang=` returns `[ { id, code, name, description, amountMinor, currency, period, durationMonths, durationDays, isLifetime, badge, sortOrder, salePriceMinor?, saleEndsAt?, maxDevices, offlineLeaseDays } ]`, active and available only, sorted. The existing jurisdiction-scoped route stays as an alias (`/api/v1/jurisdictions/{id}/subscription-packages`). *(BE-3)* Also returned: `payableMinor` (what is charged; show this), `licenceCategoryScope`, `amountMajor` and `featuresMd`. `salePriceMinor` and `saleEndsAt` are omitted when no sale is active.
- Seed: `1_MONTH`, `6_MONTH`, `1_YEAR` and `LIFETIME`. Prices are placeholders the admin edits.
- *(2026-12-23, V11)* Periods are `N_MONTH`, `N_YEAR`, `N_DAY` (N from 1 to 999, for example `7_DAY` for a week) or `LIFETIME`. A day package has `durationDays` = N and `durationMonths` = null; a month or year package the reverse; lifetime has neither. Access lasts exactly N × 24 hours for a day package and N calendar months (UTC) otherwise; a renewal adds to the current expiry. Payments keep `durationDaysSnapshot` next to `durationMonthsSnapshot`. Clients name a day package from `period` ("7 days"); an older app shows the server's `periodDisplay` ("7 Days").
- `POST /api/v1/billing/payments` body `{ subscriptionPackageId, method: "ARIFPAY_CHECKOUT" | "ARIFPAY_TELEBIRR", phone? }` returns `{ paymentReference, status, checkoutUrl? }`. Telebirr pushes a USSD prompt, so there is no URL. *(BE-3)* The response also carries `method` and `message`. The idempotency key goes in the body `idempotencyKey` or the header `Idempotency-Key`.
- `GET /api/v1/billing/payments/{reference}` returns its status. *(BE-3)* The alias `GET /api/v1/billing/payments/reference/{reference}` returns the same body. An all-digits value resolves as the numeric id. `status` ∈ `initiated|pending|succeeded|failed|expired|review_required|refunded`. Each poll also checks ArifPay directly, so the webhook is optional. The client polls every 3 s for up to 3 min, then shows "we'll confirm when the payment arrives".
  - **Status values (decided by M-2):** the client compares them case-insensitively.
    - Success: `succeeded`, `success`, `completed`, `paid`.
    - Review: `review_required`.
    - Expired: `expired`.
    - Failure: `failed`, `cancelled`/`canceled`, `rejected`, `refunded`.
    - Anything else keeps polling.
  - Phones are sent as `09XXXXXXXX` / `07XXXXXXXX`.
- ArifPay `successUrl` = `{PUBLIC_WEB_URL}/payment/return?ref=…`, which deep-links to `zeydrive://payment/return?ref=…`.
- On success, the client calls `POST /license/lease` to refresh access.
- *(BE-3)* **Premium gates answer 403** (previously 402), with `error.code` = `SUBSCRIPTION_REQUIRED` or `FREE_USAGE_EXCEEDED`. `error.details` may hold a module-specific code. Open the paywall on either code.

- *(2026-12-23)* **Pay by transfer, receipt rules.** A receipt is approved automatically only when Veritas confirms it, the amount is at least the price in ETB (after any sale or referral discount; *(2026-12-28)* more is accepted and recorded as `receivedAmountMinor`, less fails with `amount_mismatch`), the money went to one of the method's active receiving accounts (a masked number also needs the holder's name to agree), the bank matches, and the transfer is at most `payment.max_transfer_age_hours` old (system_config, default 48, Back office → Settings → Payments; falls back to `BILLING_MAX_TRANSFER_AGE_HOURS`, values outside 1–720 are ignored). The same number is also how long a started payment stays open.
- **One receipt, one access.** A payment records its receipt (`provider_transaction_id`, unique per payment method) when it succeeds **or goes to admin review**, so the same receipt cannot pass for another payment meanwhile (that one goes to review: `receipt_already_processing` or `duplicate_receipt_consumed`). An admin approval is refused (409) when another payment already gave access with the receipt or still holds it; otherwise it records the receipt. A rejection gives the receipt back. Payments an admin approved before 2026-12-23 did not record the receipt; they are matched on the number the learner typed.
- *(2026-12-26, V15)* **Receipt details checked first.** With the Veritas verifier, `POST /billing/payments/verify` refuses details that cannot be right before anything is created: **400** `error.code` = `RECEIPT_DETAILS_INVALID`, `error.details` ∈ `not_a_receipt_number|receipt_is_cbe|receipt_is_telebirr|account_digits_required`. Payment methods carry `verificationRail` (`TELEBIRR`, `CBE`…), so clients apply the same rules while typing. The rules live in three places that must agree: backend `ReceiptReference`, website `lib/billing/receipt-reference.ts`, app `components/paywall/receiptReference.ts`.
- **CBE receipts** come in two generations. An old `FT…` number needs `account_suffix` (last 8 digits of the paying account). A receipt link (old or new) or a new reference number does not: the field is hidden, and the suffix is not sent to Veritas. Keep the field optional in `verification_params`.
- **Receiver name match** (masked numbers only) accepts spelling variants of one name (Estifanos/Estiphanos): ph = f, ck/q = k, doubled letters count once, and one word may differ by one letter. At least two words must agree in order and one must be identical.
- *(2026-12-26, V15)* **Ask us to check.** `POST /api/v1/billing/payments/{paymentReference}/review-request` `{ note? (≤ 500) }` (the payment's owner) moves a refused transfer to `review_required` and returns the payment. Allowed while `canRequestReview` is true (in the verify answer and in payment details): a failed transfer, at most 30 days old, that no admin has decided. Asking again while it waits changes nothing. At most 3 requests may wait per learner (**429**). A request does not claim the receipt; the approval still refuses a receipt used elsewhere (409). The admin payment list adds `submittedReference`, `submittedFields`, `reviewRequestedAt`, `reviewRequestNote`, `receiptPayerName`, `receiptReceiverName`, `receiptAmountMinor`, `receiptPaidAt`.
- *(2026-12-27, V18)* **How-to-pay video.** `GET /billing/manual-transfer/options` adds `helpVideoId`: the 11-character YouTube id taken from `system_config` `payment.help_video_url`, or null (nothing is shown). Clients never parse links. `PUT /system/config/payment.help_video_url` accepts one YouTube video link or an empty value; anything else is **400**. The app's player page must use the base URL `https://com.zeydrive.app` (YouTube identifies an app by the Referer; without it the player shows error 153).

### 8.1 Referrals *(2026-12-23, V13)*

A **referral partner** is anyone we approve to share a code: a driving instructor, a school, a social media influencer or someone else (`partner_type` ∈ `instructor|school|influencer|other`). Status ∈ `pending|approved|suspended|rejected`; only an `approved` partner's code works. Each partner has a discount % for learners (0–90, default 10) and a commission % for the partner (0–100, default 10). Codes are 3–20 capitals and digits; input is trimmed and upper-cased.

- **Discount rule.** It applies only to the learner's **first paid purchase** (no earlier succeeded payment) and never to the partner's own code. Price with a code = list price less the discount, rounded **down to whole birr**. It does not stack with a sale: the learner pays the lower of the sale price and the code price. The price, the code, the list price, the discount and the commission % are fixed on the payment when it is created.
- **Commission rule.** Recorded when a payment with a code succeeds, by any route (automatic receipt, admin approval, ArifPay), only if the partner is still `approved` then. Base = the amount received (else the payment amount); commission = base × % rounded down to the santim. At most one per payment and one per learner (a cancelled one does not count). Status `owed → paid` (with a payout reference) or `owed → cancelled` (with a reason). Payouts are made by hand outside the system. Refunding the payment cancels an owed commission (a paid one stays paid; the admin settles it with the partner).
- **Public:** `GET /api/v1/referrals/codes/{code}` → `{ code, valid, displayName?, discountPercent? }` (no sign-in; used by the `/r/CODE` share page).
- **Signed in:**
  - `GET /api/v1/referrals/quote?code=&packageId=` → `{ code, valid, reason?, partnerName?, discountPercent?, listMinor, payableMinor, discountMinor, currency }`. `reason` ∈ `NOT_FOUND|NOT_APPROVED|OWN_CODE|NOT_FIRST_PURCHASE`; with `valid: false` the payable amount is the normal price.
  - `POST /api/v1/referrals/apply` `{ displayName, partnerType, phone?, email?, socialLink?, note?, preferredCode?, payoutDetails? }` → the partner (status `pending`). 409 if the account already applied (unless the last application was rejected); 409 if the preferred code is taken.
  - `GET /api/v1/referrals/me` → `{ partner, stats { students, owedMinor, paidMinor, owedCount, paidCount }, commissions[] }` (no learner names). `partner` is null when the account has not applied.
  - `PUT /api/v1/referrals/me` `{ phone, email, socialLink, payoutDetails }`.
- **Payments.** `referralCode?` is accepted by `POST /billing/payments`, `POST /billing/payments/manual` and `POST /billing/payments/verify`. A code that cannot be used refuses the payment: **400** `error.code` = `REFERRAL_CODE_INVALID`, `error.details` = the reason above. No code (or blank) means the normal price. Payment details (learner and admin) add `referralCode`, `listAmountMinor`, `referralDiscountMinor`.
- **Admin** (`/api/v1/admin/referrals`, admin only): `GET|POST /partners` (`?status=`), `GET|PUT /partners/{id}` (the code can change only while no payment used it, else 409; `userEmail` links an account, blank unlinks), `PUT /partners/{id}/status` `{ status }`, `GET /commissions?partnerId=&status=`, `POST /commissions/mark-paid` `{ ids, payoutReference }` (all must be `owed`, else 409), `POST /commissions/{id}/cancel` `{ reason }` (`owed` only).

### 8.2 Refunds *(2026-12-23, V13)*

The money is sent back by hand (Telebirr, bank or the ArifPay dashboard); the system only records it.

- `POST /api/v1/admin/billing/payments/{id}/refund` (admin only) `{ reason (required, ≤ 1000), refundReference? (≤ 100) }`. Only a `succeeded` payment; anything else is 400 (so a second refund is refused).
- The payment becomes `refunded` with `refundedAt`, `refundedBy`, `refundReason`, `refundReference` (new columns in V13; also in the admin payment list). Its receipt stays recorded on it, so the receipt can never give access again (an admin approval of another payment with it is 409).
- **Access:** only this payment's time is taken back. The time-limited payments of the same entitlement are replayed in payment order (as renewals are applied) without this one; when that matches the current end date the new dates are exact, otherwise (dates edited by hand) the package length is taken off the end date. With nothing left the entitlement becomes `canceled`. A lifetime is ended only if this payment bought it; the subscription that lifetime had closed is made active again. A payment linked to a lifetime it did not buy changes nothing.
- **Commission:** an owed one is cancelled (reason "Payment refunded: …"); a paid one is left as paid and reported. The learner then counts as a first-time buyer again for codes.
- Response `{ payment, accessAction: shortened|ended|unchanged|already_ended|none, accessUntil?, restoredEntitlementId?, restoredUntil?, commissionAction: none|cancelled|already_paid|already_cancelled, commissionMinor?, partnerCode?, notes[] }`.
- The app keeps premium offline until its current lease ends; the lease is not renewed past the new end.

## 9. Design system (mobile and web)

The look is modern, calm and confident, and it must be **fully legible in Amharic**.

- **Colour:**
  - Primary: **emerald `#047857`** (hover/pressed `#065F46`; tint `#ECFDF5`).
  - Accent: **amber `#F59E0B`**, for highlights, streaks and badges.
  - Danger: `#DC2626`. Success: `#16A34A`.
  - Neutrals: slate (`#0F172A` text, `#475569` secondary, `#E2E8F0` borders, `#F8FAFC` app background, `#FFFFFF` surfaces).
  - **Dark mode:** background `#0B1220`, surface `#111827`, border `#1F2937`, primary `#10B981`.
- **Typography:**
  - **Noto Sans Ethiopic** (variable or 400/500/600/700) for every text, with the system font as Latin fallback.
  - Ge'ez line height **1.6×**.
  - Sizes: 12 / 14 / 16 (body) / 18 / 22 / 28 / 34.
  - Headings at weight 700, with no all-caps for Ge'ez.
- **Shape:** radius 12 (inputs and buttons), 16 (cards), 24 (sheets). Soft shadows (`0 1px 2px rgba(15,23,42,.06), 0 4px 16px rgba(15,23,42,.06)`).
- **Spacing:** a 4-pt grid. Screen padding 20. Card padding 16–20.
- **Touch targets:** at least 48 dp. Answer options are full-width cards with the letter badge (ሀ ለ ሐ መ ሠ) in a circle.
- **Icons:** lucide only.
- **Motion:** short (150–250 ms) and purposeful. Respect reduce-motion. No heavy animation on low-end Android.
- **Mobile navigation:** bottom tabs **Home · Learn (book) · Practice · Mock test · Profile**.
  - Home has a greeting, a banner while a bank or Telebirr payment is being checked or after it failed, an exam-readiness ring with the three weakest topics to practise, "continue where you left off", a daily goal and streak, a sync and offline chip, and a licence-category switcher.
- **States:** every list has skeleton, empty, error and offline states. Locked content shows a soft lock overlay and a single "Unlock" CTA that opens the paywall.

## 10. Issues *(2026-12-28, V20)*

One list for problems, in `report_issues` with `issue_notes`. It is separate from support messages (§ contact), which are conversations.

- `POST /api/v1/issues` (no sign-in needed; 30 per hour per IP): `{category, description, source: "WEB"|"APP", questionId?, contact?, page?, appVersion?, platform?, language?}` → `{id}`. A token, when sent, sets the reporter. An unknown `questionId` is dropped, not refused. Severity starts as `MEDIUM`, status as `NEW`; the title is the start of the description.
- Categories: `TECHNICAL_ERROR, INCORRECT_ANSWER, UNCLEAR_QUESTION, TRANSLATION_ERROR, CONTENT_ERROR, PAYMENT, ACCOUNT, SUGGESTION, OTHER`. Severity: `LOW, MEDIUM, HIGH, CRITICAL`. Status: `NEW, IN_PROGRESS, RESOLVED, CLOSED`. Source: `BACKOFFICE, WEB, APP`.
- Staff (`admin`, `co_owner`, `data_entry`) under `/api/v1/admin/issues`: `GET` (filters `status` (comma-separated), `severity, category, source, reporterId, assigneeId, q, from, page, size`), `GET /stats?from=`, `GET /staff`, `GET /{id}`, `POST`, `PATCH /{id}` (`assigneeId: ""` unassigns), `POST /{id}/notes`.
- Only an admin assigns (`assigneeId` on `POST` or `PATCH` from anyone else: 403). Only an admin and the assigned person change the status. Admins and co-owners edit title, description, category and severity of any issue; data entry those of issues they logged, while open. Data entry never receive learners' names, phones, emails or the contact field. The detail says what the caller may do: `canAssign`, `canEdit`, `canChangeStatus`.
- **Pictures** (V21, `issue_images`): PNG or JPEG, 8 MB each, redrawn by the server as a JPEG of at most 2000 px (EXIF dropped, orientation applied) and stored under `issues/`, which is not served publicly. A learner adds up to 3 with the report: `POST /api/v1/issues` as `multipart/form-data` (the same fields by name, files as `images`); all learners together at most 200 a day. Staff: `POST /admin/issues/{id}/images` (multipart `images`, 5 per issue), `GET` and `DELETE /admin/issues/{id}/images/{imageId}` (delete: admin, co-owner or whoever added it). The detail carries `images[]` and `hiddenImages`: data entry don't see learners' pictures on `PAYMENT` and `ACCOUNT` issues.

## 11. Deleting an account *(2027-01-02, V22)*

- `DELETE /api/v1/users/me` closes the account at once and erases its personal and learning data; the answer does not wait for a retry when erasing fails (a nightly job repeats it). Every token of the account gets 401 afterwards.
- Payments, entitlements (`canceled`) and referral commissions stay, tied to a `users` row without personal details (`erased_at` set). Reports about content stay without the person. What is erased and kept: handbook §6.9.

## 12. New signs from co-owners *(2027-01-02, V23)*

- `POST /api/v1/admin/content/traffic-signs` is for ADMIN and CO_OWNER. From a co-owner the sign is always created with `active: false` and `approval: "waiting"`, whatever the body says; learners, packs and the public API never get it.
- `PUT /api/v1/admin/content/traffic-signs/{id}/approval` `{approved, note?}` (ADMIN, only while `waiting`): `true` switches the sign on and clears `approval`; `false` sets `returned`. A staff save of a returned sign sets `waiting` again. An admin or an import that switches the sign on also approves it.
- `SignAdmin` has `approval` (absent when there is nothing to approve) and `free`. `ReviewSummary` has `signsWaiting`, counted in `total`.
- `MediaAdmin.used` is false when no question, answer, sign, sign category, book text or explanation points at the picture.
