# BE-2 handoff: content model, importer, packs, mock draw, online practice, content admin

Status: **done**. Nothing is committed. All changes are in the `zey-drive-be/` working tree and in the new folder `zey-drive-content/`.

## Verification (2026-12-11, about 06:05)

- **`./mvnw -o package`**: 192 tests, 0 failures, BUILD SUCCESS. BE-3's code is in the tree. The run includes:
  - `HabeshadriveApplicationTests` on `zeydrive_be2` (Flyway V1–V4 + Hibernate validate);
  - the new `MockDrawServiceTest` (19 tests, including parity cases copied from mobile `mockDraw.test.ts`);
  - the new `ContentRulesTest` (7 tests).
- **Fresh database.** `zeydrive_be2` was dropped and recreated, then migrated V1→V4 and booted. **No `R2_*` variables were set** (`storage.provider=local`), as BE-3 asked.
- **CLI import against `zey-drive-content/`.**
  - Dry run: `DRY RUN OK`. Found 10 licence categories, 52 topics, 10 books, 2 sections, 12 questions, 5 sign categories, 53 signs and 53 media files. There are about 60 warnings: sections that `topics.yaml` lists but that are not written yet.
  - Real import: `IMPORT OK`. A second import created 0 rows (idempotent).
  - Broken copy, with two correct options, a missing media file, an `#` heading and a missing `media:` key: exit code **1**. Output was `ERROR file :: code :: reason` for each of the 4 errors, then "nothing was imported".
- **Export.** `--content.export-pack=../zey-drive-content/dist` wrote `pack-am.json` (version 4, the latest smoke release) plus 53 media files.
- **Curl/HTTP smoke: 53 of 53 checks pass** (`scratchpad/smoke.py`):
  - Public endpoints: topics, books, the book tree, sections, signs, licence categories, settings and `/media/*.png`.
  - Locked content: section 1.1.1 returns a teaser for an anonymous user and for a free user, and the full body for staff.
  - Admin CRUD and validation:
    - two correct options → 400 `CONTENT_VALIDATION`;
    - publishing without an explanation → 400;
    - draft → in_review → published works;
    - a student calling an admin route gets 403.
  - Other admin endpoints: question filters and text search, markdown validation, media upload, coverage, zip import dry run.
  - Releases: publish, then release list, then manifest; the manifest with its ETag returns 304; the pack download matches the manifest sha256 and has 12 questions and 53 signs.
  - Mock test, as a free user:
    - eligibility, then start: 12 questions, with answers hidden;
    - submit (idempotent), then results with explanations, then history;
    - a second start → **403 `FREE_USAGE_EXCEEDED`**;
    - the stored pass mark is 9, scaled from 37 of 50 for 12 drawn questions.
  - Practice:
    - topic questions, then answer (`isCorrect`, `correctOptionId`, `explanation`);
    - a premium topic → **403 `SUBSCRIPTION_REQUIRED`**;
    - progress works;
    - flag then un-flag: `/sync/pull` shows `flagged:false` from the tombstone.

## What changed

### Schema: `V3__content_v2.sql` (V1, V2 and V4 untouched)
- `book_sections.target_questions` (an optional coverage target).
- `content_releases`: adds `media JSONB` (the list of `{key, sha256, size}`) and `min_app_version`.
- **Dropped:**
  - the `licence_category_questions` table. Licence scoping is now by topic;
  - the legacy `assets` JSONB on questions, options and explanations;
  - `traffic_signs.sign_asset`, `additional_assets` and `real_life_assets`;
  - `traffic_sign_categories.asset`.

  Media is only `media_asset_id` now. Tips keep `assets`.
- Removed the legacy system_config keys `TOTAL_MOCK_QUESTIONS`, `PASSING_SCORE` and `MOCK_TEST_TIME_LIMIT_MINUTES`. Mock settings live in `mock_test_configs`.

### Code (new or rewritten)

**`common/storage`**
- `StorageService` with two implementations:
  - `LocalStorageService` (`storage.provider=local`, the default). Files live under `storage.local.dir`, and `media/**` is served at `/media/**`.
  - `R2ObjectStorageService` (`r2`).
- `config/CloudflareR2Config.s3Client` and the legacy `service/storage/R2StorageService` are now `@ConditionalOnProperty(storage.provider=r2)`. Local boots without any R2 env.

**`common/entitlement`**
- `EntitlementChecker` interface: `isPremium`, `freeMockTestsRemaining`, `recordFreeMockTestUse`.
- `DefaultEntitlementChecker` (never premium). BE-3's `EntitlementService` is the `@Primary` implementation.

**`module/content/service`**
- `ContentWriter`: one write path for admin and importer, so the same rules apply to both.
- `QuestionRules`, `MarkdownDialect` (the §2.1 validator, teaser, media keys, table rows, prose length) and `MediaService` (sha256, width and height, unchanged files skipped).
- `ContentSettingsService`, `ContentAccess` (licence and free rules) and `PublicContentService`.

**`module/contentpack`**
- `PackBuilder` (the §4 JSON) and `ContentReleaseService` (publish, manifest, pack bytes, export bundle).
- `importer/ContentFolderParser`, `ContentImportService`, `ContentCliRunner` and `ImportReport`.

**`module/assessment`**
- `MockDrawService`: §5, a line-by-line port of mobile `mockDraw.ts`.
- `GradingService`, used by BE-3's sync re-grade; `QuestionPresenter`; `MockTestService`; the new `MockTestController`.

**`module/learning`**
- `PracticeService`, which provides `recordAttempt` for sync, flags that write `sync_tombstones` on un-flag, and progress.
- `PracticeController`.

**`module/admin`**
- `AdminContentController`, `AdminContentService` and `AdminQuestionContentService`.

**Removed (legacy, replaced by the APIs below)**
- Controllers and services:
  - the old `ContentController` (`/categories`, tips, explanations, traffic-sign controllers);
  - `LearningController` (the revision paging flow);
  - `AssessmentController` and the old mock generator;
  - `AdminQuestion…`, `AdminCategory…`, `AdminExplanation…`, `AdminTrafficSign…` and `AdminTrafficSignCategory…`.
- Question↔licence assignment endpoints on `AdminLicenceCategoryController`. Its CRUD and `GET /{id}/questions` remain; it now lists the questions available through topics.

**Configuration**
- `application.yml` adds:
  - `storage.provider` (`STORAGE_PROVIDER`, default local);
  - `storage.public-base-url`;
  - `storage.local.dir` (`STORAGE_LOCAL_DIR`, default `./storage`);
  - `content.min-app-version` (default 2.0.0).
- `.env.example` and `.gitignore` (`/storage/`) are updated.
- `SecurityConfig` permits `GET /api/v1/content/**` and `GET /media/**`.

## Rules as implemented (also written into CONTRACT §2, §3.2 and §5)

**Licence scope**
- A topic is available for licence L when its own list is empty or contains L, **and** it has no parent or the parent's list is empty or contains L.
- A section is available when its own list allows L and the book's list allows L.

**Free and locked**
- A topic is free when its own `is_free` or its parent's is true. A question is free when its topic is free.
- A section is free when its own `is_free` is true, or failing that its book's.
- `locked` means not free, and the caller is neither premium nor staff (ADMIN/DATA_ENTRY).
- A locked section body is the **first paragraph only** (the teaser).

**Coverage target**
- `targetQuestions` override, else 0 when there is no body and no signs.
- Otherwise `max(3, ceil(proseLength/400)) + max(tableRows, linkedSigns)`. `proseLength` is the length of the Amharic body without table lines.
- **green** when published ≥ target, **amber** at ≥ 50 %, **red** otherwise.

**Mock pass mark**
- A shorter test (small bank) uses `ceil(passMark × drawn / totalQuestions)`, clamped to 1..drawn. BE-3 uses the same rule for synced tests.
- A licence category without an active config uses the default licence category's config.

**Status**
- Admin-created questions default to `published`; imports default to `draft`.
- Publishing re-validates the question. Backward moves are allowed.

## API reference

Every JSON response is wrapped as `{success, data, message, error}`. Pages are `{content:[…], page:{number,size,totalElements,totalPages}}`.

**Errors:**
- Content validation: **400** `{error:{code:"CONTENT_VALIDATION", message, details:[{file, code, reason}]}}`.
- Not found: 404.
- Premium gates: **403** `SUBSCRIPTION_REQUIRED` / `FREE_USAGE_EXCEEDED` (BE-3 normalises them).

### Public (no auth; a token is optional and unlocks content for premium users and staff)

`?lang=` follows CONTRACT §1. `fallback:true` appears only when the text fell back to Amharic.

| Method | Path | Returns |
|---|---|---|
| GET | `/api/v1/content/topics?licenceCategoryId&lang` | `[TopicView{id, code, parentId, name, description, icon, sort, isFree, questionCount, licenceCategoryIds, sectionIds, fallback?, children:[TopicView]}]`. Only live topics available for the licence. A level-1 count includes its children |
| GET | `/api/v1/content/books?licenceCategoryId&lang` | `[BookView{id, code, number, title, description, sort, isFree, licenceCategoryIds, sectionCount}]` |
| GET | `/api/v1/content/books/{idOrCode}?licenceCategoryId&lang` | `BookView` + `sections:[SectionNode{id, bookId, parentId, number, title, sort, isFree, locked, licenceCategoryIds, children}]` |
| GET | `/api/v1/content/sections/{idOrNumber}?lang` | `SectionView{id, bookId, bookCode, parentId, number, title, sort, isFree, locked, bodyMd, mediaBaseUrl, questionCount, topicIds, previous:{id,number,title}?, next?}`. `bodyMd` is the teaser when `locked` |
| GET | `/api/v1/content/traffic-signs?lang` | `[SignCategoryView{id, code, name, description, sort, mediaKey, mediaUrl, signs:[SignView{id, categoryId, code, name, description, mediaKey, mediaUrl, sectionId, sectionNumber, sort}]}]` |
| GET | `/api/v1/content/traffic-signs/{id}?lang` | `SignView` |
| GET | `/api/v1/content/licence-categories?lang` | `[{id, code, name, description, sort, isDefault, questionCount}]` |
| GET | `/api/v1/content/settings` | `{maxOptions, freeMockTests, mediaBaseUrl}` |
| GET | `/api/v1/content/manifest?lang=am` | `{version, lang, packUrl, sha256, size, mediaBaseUrl, media:[{key, sha256, size}], minAppVersion, publishedAt}`. `ETag: "am-<version>"`; `If-None-Match` → 304. Returns 404 before the first release. An unknown language falls back to `am` |
| GET | `/api/v1/content/packs/{lang}/{version}` (`{version}` may end in `.json.gz`) | `application/gzip` bytes, immutable cache |
| GET | `/media/{key}` | Media file (local storage only; with R2 `mediaBaseUrl` points at the bucket) |

### Learner (auth)

| Method | Path | Body → result |
|---|---|---|
| GET | `/api/v1/mock-tests/eligibility` | `{premium, freeMockTestsRemaining, canStart}` |
| POST | `/api/v1/mock-tests/start` | `{licenceCategoryId?}` (default licence when absent) → **201** `SessionView{sessionId, licenceCategoryId, configId, status:"in_progress", totalQuestions, durationMinutes, passMark, startedAt, expiresAt, freeMockTest, questions:[{id, code, topicId, type, text, mediaKey, mediaUrl, options:[{id, text, mediaKey, mediaUrl}]}]}`. Options come in draw order, with no `isCorrect`. 403 `FREE_USAGE_EXCEEDED` |
| GET | `/api/v1/mock-tests/{sessionId}` | `SessionView`. Questions are included only while in progress |
| POST | `/api/v1/mock-tests/{sessionId}/submit` | `{answers:[{questionId, selectedOptionId}], durationSec?}` → `ResultView{sessionId, licenceCategoryId, status:"completed", score, totalQuestions, passMark, passed, durationSec, startedAt, completedAt, items:[{order, questionId, text, mediaKey, mediaUrl, type, topicId, options:[…isCorrect], selectedOptionId, correctOptionId, isCorrect, explanation, sectionNumbers}]}`. Idempotent once completed. Unanswered or foreign options count as wrong |
| GET | `/api/v1/mock-tests/{sessionId}/results` | `ResultView` |
| POST | `/api/v1/mock-tests/{sessionId}/abandon` | — |
| GET | `/api/v1/mock-tests?status&page&size` | Page of `{sessionId, licenceCategoryId, status, score, totalQuestions, passMark, passed, durationSec, startedAt, completedAt, expiresAt}` |
| GET | `/api/v1/practice/topics/{topicId}/questions?licenceCategoryId&shuffle=true&lang` | `{topicId, topicCode, isFree, total, questions:[QuestionView]}`. A level-1 topic includes its children. 403 `SUBSCRIPTION_REQUIRED` for paid topics |
| POST | `/api/v1/practice/answer` | `{questionId, selectedOptionId, timeMs?}` → `{isCorrect, correctOptionId, explanation, sectionNumbers}`. Recorded as a revision attempt |
| GET | `/api/v1/practice/progress` | `[{topicId, answered, correct, total}]` |
| GET | `/api/v1/flags?page&size` | Page of `{questionId, questionCode, topicId, text, mediaUrl, flaggedAt}` |
| POST / DELETE | `/api/v1/flags/{questionId}` | Flag or un-flag. Un-flag writes a `sync_tombstones` FLAG row, so `/sync/pull` propagates it |

### Admin content (ADMIN or DATA_ENTRY; settings, releases and import are ADMIN only), base `/api/v1/admin/content`

Request bodies are the `ContentDrafts` classes. Every text is a **language map** (`{"am":"…","om":"…"}`), and `am` is required on create. **On update, absent fields are left unchanged.** DELETE means `active=false`.

| Method | Path | Body / params → result |
|---|---|---|
| GET | `/topics` | `[TopicAdmin{id, code, parentId, parentCode, name{}, description{}, sort, isFree, effectiveFree, icon, active, licenceCategoryIds, sectionIds, sectionNumbers, questionCount, children:[TopicAdmin]}]` |
| GET | `/topics/{id}` | `TopicAdmin` |
| POST | `/topics` | `{code, parentId? \| parentCode?, name{}, description{}, sort, isFree, icon, active, licenceCategoryIds? \| licenceCategories?[codes], sectionIds? \| sections?[numbers]}` → 201 |
| PUT | `/topics/{id}` | Same body (partial). `parentCode:""` makes the topic level 1 |
| DELETE | `/topics/{id}` | Deactivate |
| GET | `/books` | `[BookAdmin{id, code, number, title{}, description{}, sort, isFree, active, licenceCategoryIds, sectionCount}]` |
| GET | `/books/{id}` | `BookAdmin` + `sections:[SectionAdmin tree; titles only, bodyMd null]` |
| POST / PUT / DELETE | `/books`, `/books/{id}` | `{code, number:"1", title{}, description{}, sort, isFree, active, licenceCategoryIds \| licenceCategories}` |
| GET | `/sections/{id}` | `SectionAdmin{id, bookId, bookCode, parentId, number, title{}, bodyMd{}, sort, isFree (null = inherit), effectiveFree, active, targetQuestions, licenceCategoryIds, questionCount, signIds, updatedAt}` |
| POST / PUT / DELETE | `/sections`, `/sections/{id}` | `{number:"1.1.1", bookId \| bookCode, title{}, bodyMd{}, sort, isFree, inheritFree:true (clears isFree), active, targetQuestions, licenceCategoryIds \| licenceCategories}`. The parent is derived from the number. The body is validated against §2.1 |
| POST | `/markdown/validate` | `{md}` → `{valid, errors[], teaser, mediaKeys[], tableRows, proseLength}`, for live editor feedback |
| GET | `/questions?topicId&sectionId&status&type&active&q&page=0&size=20` | Page of `{id, code, type, status, active, topicId, topicCode, sectionNumbers, difficulty, text (am), optionCount, hasExplanation, media, updatedAt}`. `topicId` includes child topics. `q` matches the code or any language's question text. Sorted by `updatedAt` descending |
| GET | `/questions/{id}` | `QuestionAdmin{id, code, type, topicId, topicCode, sectionIds, sectionNumbers, difficulty, shuffleOptions, media, mediaUrl, status, sourceRef, active, text{}, options:[{id, position, text{}, correct, media, mediaUrl}], explanation{}, createdAt, updatedAt}` |
| POST | `/questions` | `{code?, type:"SINGLE_CHOICE" \| "TRUE_FALSE", topicId \| topic, sectionIds \| sections, difficulty 1..3, shuffleOptions, media?, status? (default published), sourceRef?, active?, text{}, options:[{id?, text{}, correct, media?}], explanation{}}` → 201. Without `code`, one is generated. The §2 rules apply |
| PUT | `/questions/{id}` | Same, partial. When `options` is sent it replaces the list: matched by `id` when ids are given, otherwise by position. Removed options are soft-deleted, which keeps attempt history. `explanation:{}` deletes the explanation |
| PUT | `/questions/{id}/status` | `{status:"draft" \| "in_review" \| "published"}` |
| DELETE | `/questions/{id}` | Deactivate |
| GET / POST / PUT / DELETE | `/traffic-sign-categories[/{id}]` | `{code, name{}, description{}, sort, media, active}` → `{…, mediaUrl, signCount}` |
| GET | `/traffic-signs?categoryId&sectionId`, `/traffic-signs/{id}` | `SignAdmin{id, code, categoryId, categoryCode, name{}, description{}, media, mediaUrl, sectionId, sectionNumber, sort, active}` |
| POST / PUT / DELETE | `/traffic-signs[/{id}]` | `{code, categoryId \| category, name{}, description{}, media, sectionId \| section, sort, active}` |
| POST | `/media` (multipart `file`, `key?`) | ≤ 10 MB, png/jpg/webp/gif/svg → 201 `{id, key, mime, width, height, sha256, size, storage, url, updatedAt}`. Re-uploading under the same key replaces the file |
| GET | `/media?prefix=` | `[MediaAdmin]` |
| GET / PUT | `/settings` | `{maxOptions (2..5), freeMockTests (≥ 0)}` |
| GET | `/coverage?bookId` | `{totals:{sections, green, amber, red, published, target}, sections:[{id, number, title, bookId, bookCode, depth, published, unpublished, target, targetOverride, status, proseLength, tableRows, signs, topicIds}], topics:[{topicId, code, name, parentId, published, target, status}]}` |
| GET | `/releases` | `[{id, version, lang, publishedAt, publishedBy, sha256, size, storageKey, mediaCount, notes, minAppVersion}]`, newest first |
| POST | `/releases` | `{notes?}` → 201, one release per pack language (`am` plus each `is_content_enabled` language), all sharing the new version |
| GET | `/releases/preview?lang=am` | The pack JSON the next release would contain. Nothing is stored |
| POST | `/import` (multipart `file` = zip of the content folder, `dryRun=true\|false`) | `ImportReport{dryRun, ok, errors:[{file, code, reason}], warnings:[…], counts{}, created{}}`. Returns **200 even when `ok:false`**; nothing is written then |

**Other admin routes:**
- Mock configs keep their existing routes, `/api/v1/admin/mock-test-configs` (CRUD; `topicWeights` keys must be level-1 topic ids, weights ≥ 0).
- Licence categories: `/api/v1/admin/licence-categories`.
- Translations: BE-1's `/api/v1/admin/{entity}/{id}/translations`.

## Import and export

```bash
cd zey-drive-be && ./mvnw -o package -DskipTests
# env: DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET and the rest of .env.example (empty is fine; no R2_* needed for local)
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.import.path=../zey-drive-content --content.import.dry-run=true   # validate only
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.import.path=../zey-drive-content                                 # import (one transaction)
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import \
     --content.export-pack=../zey-drive-content/dist [--content.export-lang=am] # pack-am.json + media/
```

- Exit codes: 0 means OK; 1 means validation errors (`ERROR file :: code :: reason`, nothing written); 2 means an unexpected failure.
- The import profile runs with no web server.
- The exported pack's `version` is the latest release (0 if none), so publish a release first.
- To bundle the pack into the mobile app (run from `zey-drive-mobile/`): `node scripts/sync-content-pack.js --pack ../zey-drive-content/dist/pack-am.json --media-dir ../zey-drive-content/dist/media`. I did not run this; mobile is not my folder.

## `zey-drive-content/` summary

- **`README.md`**: the authoring guide covering format, rules, own-words policy, coverage, workflow and commands.
- **`settings.yaml`**: maxOptions 4, freeMockTests 1, lease and devices.
- **`licence-categories.yaml`**: the 10 codes.
- **`topics.yaml`**: 14 level-1 topics and 38 children, from IMPLEMENTATION_PLAN §5.4, in Amharic. Only `signs` is free.
- **`book/ch01..ch10/_chapter.yaml`**: only **ch02** has `isFree: true`. Licence scopes are set on ch06 (DRY), ch07 (LIQUID), ch08 (TAXI + PUBLIC), ch09 (MOTO) and ch10 (DRY + LIQUID).
- **`book/ch01/1.1.md`** and **`1.1.1.md`**: taken from the OCR. 1.1.1 has the 53-row sign table with `media:signs/1.1.1/N.png`.
- **`media/signs/1.1.1/1..53.png`** and **`traffic-signs.yaml`**: 5 categories, and signs w-01..w-53 linked to 1.1.1.
- **`questions/1.1.1.yaml`**: 12 questions in our own words, all published and with explanations. They include one TRUE_FALSE and one "ሁሉም መልስ ናቸው" question with `shuffleOptions: false`.
- **`dist/`**: generated (`pack-am.json` + `media/`).

## Known issues and follow-ups

1. **Removed legacy endpoints.** W-1 and the old web/mobile code may still call them:
   - `/api/v1/categories*`;
   - tips and explanations public endpoints;
   - the old revision paging (`/revision/**`);
   - `/mock-tests/questions`;
   - the old admin question, category and traffic-sign routes.

   W-2 must use `/api/v1/admin/content/**`. **Tips have no public or admin content endpoint now.** They are still editable through BE-1's translation API.
2. **Coverage is red everywhere for now.** 1.1.1 has 12 of 56 questions, because each of the 53 signs should get a question.
3. **Import warnings.** `topics.yaml` lists about 60 sections that do not exist yet. Each import warns about them, and the links are made automatically once the sections are imported.
4. **Scope to confirm.** The ch10 licence scope (DRY + LIQUID) and the topic→section mapping were inferred from the OCR table of contents. A domain expert should confirm them.
5. **Packs and media are local by default** (`./storage`, relative to the working directory). For production set `STORAGE_PROVIDER=r2` plus the `R2_*` variables and `STORAGE_PUBLIC_BASE_URL` (CDN). Then `packUrl` and `mediaBaseUrl` point at the bucket. Content already stored locally must be re-uploaded: run the import again, then publish a release.
6. **Draw parity uses doubles.** `MockDrawService` uses double-precision fractions (`exact - floor(exact)`) to match the JS reference bit for bit. Keep the two in step when either changes.
7. **Media keys must exist when referenced.** Markdown `media:` keys in a section body must already exist (in `media/` or the DB). In the admin, upload media before saving a body that references it.
8. **Admin text search is unindexed.** `q` uses `lower(question_text) LIKE`, which is fine for thousands of rows.
9. **Mock tests on BE-3's sync path.** `recordCompleted`, which BE-3 can use, is in `MockTestService`. BE-3's `SyncEventApplier` writes `mock_tests` with JDBC and its own grading through `GradingService`. Both use the same pass-mark scaling.
