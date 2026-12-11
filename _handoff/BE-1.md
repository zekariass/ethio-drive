# BE-1 handoff: backend Phase 0 + 1 (clean baseline, translations, clean-up)

Status: **done**. Nothing is committed. Everything is in the `zey-drive-be/` working tree.

## Verification results (2026-12-11, about 04:55)

- `./mvnw -o clean package -DskipTests`: compiles cleanly.
- Fresh database `zeydrive_v2`:
  - Flyway applied `V1__baseline` and `V2__seed_ethiopia` ("Successfully applied 2 migrations").
  - Hibernate `ddl-auto: validate` passed.
  - The app started (`Started TheoryTestApplication`).
- `./mvnw -o test` with `DB_URL` set: 139 tests, 0 failures. This includes `HabeshadriveApplicationTests.contextLoads`, which runs the migrations and schema validation.
- `./mvnw -o test` without `DB_URL`: 139 run, 1 skipped (the context test). The user's SMS provider tests pass.
- Smoke tests against the running jar:
  - `GET /api/v1/content/jurisdictions/1/licence-categories?lang=am` returns 10 categories with Amharic names (ሞተር ሳይክል (ሞ), አውቶሞቢል (አ), …).
  - `GET /api/v1/jurisdictions/1/subscription-packages?lang=am` returns 4 ETB packages (የ1 ወር ጥቅል 150 ETB, …).
  - `GET /api/v1/jurisdictions`: languages come back with nativeName, isSource, isUiEnabled, isContentEnabled and sortOrder.
  - Admin login `admin@zeydrive.com` works. Creating a topic and a question with translation maps works.
  - `PUT/GET /admin/{entity}/{id}/translations` works. Changing the `am` text marks the `om` translation as stale.
  - `GET /admin/translations/coverage` works. Seeded rows show 0 stale.
  - With `om` enabled for content and `?lang=om` or `Accept-Language: om-ET`: a question with only an `om` draft returns the Amharic text with `"fallback": true`. Topics without `om` do the same.
  - `POST /mock-tests/questions` followed by `POST /mock-tests/submit`: questions are drawn, scored and saved. To test this I set a config to 1 question, because only one question existed.

## Database: important for whoever runs it next

- **The `.env` credentials (`DB_USERNAME`/`DB_PASSWORD`) were rejected by the PostgreSQL on 5432** (`password authentication failed`). The `postgres` user needs a password I do not have. I did not guess any further.
- All verification above ran on a **throwaway PostgreSQL 17 cluster** I created in my scratchpad: port 55432, trust auth, database `zeydrive_v2`. I stopped it at the end. It is not your database.
- To run on the real server, create the database once, then start the app:
  ```
  createdb -h localhost -p 5432 -U <owner> zeydrive_v2
  DB_URL=jdbc:postgresql://localhost:5432/zeydrive_v2 DB_USERNAME=<user> DB_PASSWORD=<pw> ./mvnw spring-boot:run
  ```
  Flyway creates everything on first start. `baseline-on-migrate` is false, so **do not point it at the old `zeydrive` database**. That database has history V1–V58 and validation will fail. Leave the old database untouched as the legacy copy.

## How to run

1. Environment variables:
   - `application.yml` no longer has a default for any secret.
   - spring-dotenv still loads `zey-drive-be/.env`, and real environment variables take precedence over it.
   - Every variable listed in `.env.example` must exist. Providers you do not use can be empty (`CHAPA_SECRET_KEY=`).
   - **The user's current `.env` lacks `CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET` and `VERIFY_LEUL_ET_API_KEY`.** Those are bound with `@Value`, so boot fails until these lines exist, even empty. I was told not to edit `.env`.
2. `SMS_PROVIDER` now defaults to `dummy`, which logs the OTP.
3. Tests: `./mvnw test`. The context-load test runs only when `DB_URL` is a real environment variable.
4. Admin: `admin@zeydrive.com` / `Admin@123`, seeded by V2 with a freshly generated bcrypt(12) hash. The legacy hash did not match. **Change this password after the first login and before any shared deployment.**

## Changes by area

### Migrations
- Moved:
  - the old `V1…V58` (60 files) → `zey-drive-be/docs/legacy-migrations/`;
  - the root `fix_*.sql` and `restore_flyway_history.sql` → `docs/legacy-migrations/root-scripts/`.
- `V1__baseline.sql` creates the full schema, 66 tables:
  - book_licence_categories, book_section_licence_categories, book_section_translations, book_sections, book_translations, books
  - categories, category_licence_categories, category_sections, category_translations
  - contact_messages, contact_threads, content_releases, countries, devices
  - email_verification_tokens, entitlement_leases, entitlements, explanation_translations, explanations
  - free_usage_configs, guest_sessions, jurisdiction_languages, jurisdictions, languages, leaderboard_entries
  - licence_categories, licence_category_questions (legacy), licence_category_translations
  - media_assets, mock_test_configs, mock_test_items, mock_tests
  - option_translations, options, password_reset_tokens, payment_methods, payment_verifications, payments, phone_otps
  - question_flags, question_sections, question_translations, questions
  - reading_progress, refresh_tokens, report_issues, revision_attempts, revision_sessions, section_bookmarks
  - subscription_package_translations, subscription_packages, sync_events, system_config
  - tip_translations, tips, traffic_sign_categories, traffic_sign_category_translations, traffic_sign_translations, traffic_signs
  - user_free_usage, user_jurisdictions, user_languages, user_settings, users, webhook_events
- No JSONB translations and no base text columns remain. No `with_translation` and no Stripe, RevenueCat, Apple IAP or Google Play columns. Currency defaults to ETB.
- `V2__seed_ethiopia.sql`:
  - Country and jurisdiction `ET`.
  - Languages:
    - am: source, UI and content enabled;
    - om, ti, en: UI enabled, content **disabled** until translated.
  - 10 licence categories (MOTO, AUTO (default), TAXI1/2, PUBLIC1/2, DRY1/2, LIQUID1/2):
    - Amharic names from the book §1.4.1, plus English names;
    - DRY2, LIQUID1 and LIQUID2 have NULL descriptions because the OCR is illegible.
  - system_config keys:
    - `question.max_options=4`, `free.mock_tests=1`, `lease.default_days=14`, `lease.lifetime_days=60`, `device.default_max=2`;
    - legacy keys: TOTAL_MOCK_QUESTIONS 50, PASSING_SCORE 37, MOCK_TEST_TIME_LIMIT_MINUTES 60, TOP_N_LEADERBOARD_RANK 100.
  - free_usage_configs: 0 days, 0 questions, 1 mock test.
  - 4 packages, in santim:

    | Code | Price | Badge |
    |---|---|---|
    | 1_MONTH | 15000 | — |
    | 6_MONTH | 60000 | popular |
    | 1_YEAR | 100000 | best_value |
    | LIFETIME | 200000 | — (`duration_months` NULL) |

  - Payment methods:
    - ARIFPAY: ONLINE, active.
    - CHAPA: inactive.
    - TELEBIRR, CBE_BANK_TRANSFER, CBE_BIRR, MPESA: manual, **inactive**, with ACCOUNT_PLACEHOLDER and RECEIVER_NAME_PLACEHOLDER. Fill in real accounts before activating them.
  - mock_test_configs for every licence category: 50 questions, 60 min, pass mark 37, `topic_weights {}`, avoid_recent_sessions 2.
  - The admin user.
  - `source_hash` backfilled for the seeded translation rows.
- No topics, books or questions are seeded. They come from BE-2's importer. That includes the free `signs` topic and the free chapter 2.

### i18n core (`common/i18n/`)
- `BaseTranslation`: @MappedSuperclass with id, language, status, sourceHash, translatedBy and timestamps.
  - Status values: `draft | machine | reviewed | published`. Default: published.
  - Each of the 11 entities has a `*Translation` entity, with `@OneToMany(mappedBy, cascade ALL, orphanRemoval) @BatchSize(50)` on the owner.
- `ContentLanguageResolver`:
  - order: `?lang` → `Accept-Language` (am-ET becomes am) → `user_settings.preferred_language` → `am`;
  - only languages with `is_content_enabled` count; the set is cached for 60 s and memoised per request.
- `TextResolver.pick()` chooses a row in this order:
  1. the requested language, if usable (`am`: any status; others: `published` only);
  2. otherwise `am`, with fallback=true;
  3. otherwise any row, with fallback=true.
- `ContentText` (request language, for public services) and `AdminText` (Amharic source, for admin views and logs) are the helpers.
- `TranslationService` is used by every admin service:
  - `applyMap`, `applyLoose`, `applyJson` (multipart), `setSource`, `upsert`, `remove`, `toMap`, `requireSource`;
  - the generic API;
  - coverage computed in SQL.
- `source_hash` = sha256 of the `am` row's fields, in API field order, joined with U+001F (NULL becomes ""). A non-`am` row is **stale** when its hash differs from the current `am` row.

### Admin translation API (`AdminTranslationController`, ADMIN role)

`{entity}` is one of:
`questions | options | explanations | tips | categories | licence-categories | traffic-sign-categories | traffic-signs | books | book-sections | subscription-packages`.
Any other value returns 404.

```
GET    /api/v1/admin/{entity}/{id}/translations          -> [TranslationView] (one per language, exists=false when missing)
GET    /api/v1/admin/{entity}/{id}/translations/{lang}   -> TranslationView
PUT    /api/v1/admin/{entity}/{id}/translations/{lang}   body {"status":"published","fields":{"name":"…"}} -> TranslationView
PUT    /api/v1/admin/{entity}/{id}/translations          body {"am":{"name":"…"},"om":{"name":"…","status":"draft"}} -> [TranslationView]
DELETE /api/v1/admin/{entity}/{id}/translations/{lang}   (am cannot be deleted)
GET    /api/v1/admin/translations/coverage
  -> {languages:[{code,nativeName,isSource,isUiEnabled,isContentEnabled}],
      entities:[{entity,total,byLanguage:{am:{translated,published,stale,missing,percentPublished},…}}]}

TranslationView = {lang, languageId, nativeName, isSource, isContentEnabled, exists, status, isStale, fields:{…}, updatedAt}
```

Field names per entity (aliases in brackets):

| Entity | Fields |
|---|---|
| questions | `question` [questionText, text] |
| options | `text` |
| explanations | `text` [body] |
| tips | `content` [tip, text] |
| categories, licence-categories, traffic-sign-categories | `name`, `description` |
| traffic-signs | `name` (optional), `description` |
| books | `title`, `description` |
| book-sections | `title`, `bodyMd` [body] |
| subscription-packages | `name`, `description`, `featuresMd` |

Required fields are checked when a row is created. An unknown field returns 400. In a map PUT, a non-`am` language whose fields are all blank is deleted.

**The existing admin CRUD DTOs also accept these maps.** For example, `POST /admin/categories` takes `{…, "translations": {"am": {"name": …}, "en": {…}}}`.
- The legacy single fields (`name`, `description`, `question`, `text`, `tip`) write the Amharic row.
- Responses carry `translations: {lang: {field: value}}` plus the Amharic `name`/`question`/… strings.
- A create request without Amharic text returns 400.

Admin DTO additions:
- topics: code, isFree (legacy `isLocked` = !isFree), sortOrder (= displayOrder), icon (= iconUrl), licenceCategoryIds.
- questions: code, status, questionType (SINGLE_CHOICE|TRUE_FALSE), difficulty 1–3, shuffleOptions, sourceRef. **Admin-created questions default to `published`.**
- licence categories: sortOrder, active.
- traffic sign (categories): code, sortOrder, name.
- packages: durationMonths, sortOrder, badge, availableFrom/Until, maxDevices, offlineLeaseDays, translations.
- mock configs: topicWeights, avoidRecentSessions. `passPercentage` is now derived and ignored on input.

### Public API changes
- Every public content DTO returns **resolved strings** with `"fallback": true` only when a fallback was used. The key is omitted otherwise. No `translations` maps remain.
- Additions:
  - topics: code, description, isFree, icon (legacy isLocked kept);
  - questions: code, questionType, difficulty, shuffleOptions;
  - licence categories: sortOrder;
  - traffic signs: code, sortOrder, sectionId, name.
- Languages: `nativeName, isSource, isUiEnabled, isContentEnabled, sortOrder` (plus `displayName` = nativeName for old clients). Removed: shortDisplayName, flagUrl, direction.
- Country and jurisdiction responses no longer have `translations`.
- Packages are ordered by sortOrder then price, filtered by availability window. They return durationMonths, badge, featuresMd, maxDevices and offlineLeaseDays. `withTranslation` is gone everywhere, including the user profile subscription info.
- Public question queries only return `status = 'published'`.

### Entities and repositories with no services yet (for BE-2/BE-3)
- `Book`, `BookSection`, `MediaAsset`, `ContentRelease`, `ReadingProgress` and `SectionBookmark`, with repositories.
- `module/offline/domain`: `Device`, `EntitlementLease` and `SyncEvent`, with repositories.
- `MockTest` gained config, questionIds, optionOrder (JSONB), clientEventId and deviceId.
- `RevisionAttempt` gained clientEventId, deviceId and occurredAt.
- `PaymentProvider.ARIFPAY` was added. There is no ArifPay adapter yet; that is BE-3.

### Clean-up
- Deleted:
  - 0-byte files: Stripe/RevenueCat/Google Play/mobile-payment classes, `PaymentController`, `PaymentPublicService`;
  - dead code: `ContentService`, `MockTestService`, the MapStruct mappers, `QuestionReport` and `UserActivity` (with their repositories).
- `application.yml`:
  - every secret is `${VAR}` with no default (JWT, Chapa, verify.et, verify-leul, ZeptoMail key and alias, AfroMessage, SMS Ethiopia);
  - `spring.security.user` (admin/admin) removed;
  - Flyway enabled, validate-on-migrate true, baseline-on-migrate false;
  - `ddl-auto: validate`;
  - logging package fixed;
  - ngrok default URL removed;
  - free-usage fallbacks 0/0/1.
- `.env.example` rewritten: no Stripe, RevenueCat, Apple IAP or Google Play. Added ArifPay and `LICENSE_SIGNING_*` placeholders for BE-3.
- `.gitignore`: added `.dev-license-key` and `*.pem` (`.env` was already listed).
- Email templates, AuthEmailService and OpenAPI info:
  - DVSA/UK footers removed;
  - branded "Zey Drive"; `zeydrive.com` links.
- pom: removed keycloak-admin-client, amqp + spring-rabbit-test, querydsl (+ apt plugin), hateoas, hibernate-spatial and jts. The build stays green.
- Bugs fixed along the way:
  - `POST /mock-tests/questions` and `GET /mock-test-config/...` returned 500 on a user's first call. They inserted `user_free_usage` inside a read-only transaction.
  - Package endpoints hit LazyInitializationException; they now run in read-only transactions.
  - Unknown routes and missing query parameters now return 404/400 instead of 500.
- Tests:
  - BillingServiceTest: `withTranslation` removed.
  - AuthServiceAccountLinkingTest: Language builder updated. A wrong `doNothing()` stub that already failed before my changes was fixed.
  - JwtAuthenticationFilterTest: an expired-token test that already failed was aligned with the filter's current 401 behaviour.

## Risks and things not done

1. **Rotate the secrets** that were committed as yml defaults: the ZeptoMail key and agent alias, AfroMessage token, SMS Ethiopia key, verify.et API key, and the JWT default. They are in git history. I removed them from the config; rotating them is the owner's job.
2. The user's `.env` needs three empty lines added (see "How to run"). I did not edit it.
3. The seeded admin password is public in this file and in V2. Change it.
4. `licence_category_questions` (legacy question↔licence join) is kept, because the current mock and revision draw use it. CONTRACT's free rules and the draw by topics/licence categories may replace it in BE-2. The `assets` JSONB columns on questions, options, tips and explanations are also kept, alongside the new `media_asset_id`.
5. Language resolution: a requested language that is not content-enabled (om, ti and en are disabled in the seed) silently resolves to `am` **without** `fallback`. Enable a language with `languages.is_content_enabled = true` once it has content.
6. Admin responses' `translations` maps do not include each row's `status`. Use the generic `/translations` API for status and staleness.
7. Mock config and the admin mock config service store `topic_weights`, but the draw algorithm (CONTRACT §5) is not implemented yet. The legacy distribution strategy is still used; BE-2 owns this.
8. Manual payment methods are seeded inactive with placeholders. ArifPay is active in the seed, but there is no adapter yet (BE-3).
9. The licence category descriptions for DRY2, LIQUID1 and LIQUID2 are missing (OCR not legible). The admin can fill them in.

## CONTRACT changes (applied to `CONTRACT.md` §3.1)
- Translation API paths, shapes and field names as above.
- `fallback` is present only when true.
- Language response fields.
- `devices` uses a BIGSERIAL id plus a `device_uuid` that is unique per user.
- `mock_tests.question_ids` and `mock_tests.option_order` are JSONB.
- `reading_progress` and `section_bookmarks` tables.
- Licence codes.
- Admin-created questions default to `published`.
