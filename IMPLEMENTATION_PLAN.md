# Zey Drive: Ethiopian Driving Theory App, Analysis and Implementation Plan

_Prepared 2026-12-11 from a review of `zey-drive-be`, `zey-drive-fe`, `zey-drive-mobile` and `materials/`._

---

## 1. Where things stand

### 1.1 The codebases have already moved away from Theory Spot, but unevenly

| | Backend (`zey-drive-be`) | Mobile (`zey-drive-mobile`) | Web (`zey-drive-fe`) |
|---|---|---|---|
| Stack | Spring Boot 3.4.5, Java 21, PostgreSQL, Flyway (V58), Cloudflare R2 storage | Expo 54, RN 0.81, NativeWind, zustand, React Query | Next.js 16, React 19, Tailwind 4, next-intl, zustand |
| Payments | Chapa, verify.et and manual transfer. Stripe and RevenueCat removed (V54) | Matches the backend billing API (`/billing/*`), ETB | **Still calls Stripe endpoints the backend no longer has.** Checkout is broken |
| Auth | JWT. Email, Google, Apple, **phone OTP** (Ethiopian SMS providers), guest | Phone OTP and guest flow implemented | Email and Google only |
| Locales | `languages` table | am (default), en, ti, so, ar | en (default), am, ti, so, ar |
| Reading material | **No model** | 7 books hand-typed into `src/config/reading-material/books.ts` (2,493 lines). Images are placeholders | None |
| Offline | None: no sync endpoint, versioning or device tracking | Almost none. Only an in-progress mock test survives a restart. **First launch needs the internet** | `sw.js` caches static files only, never API data |

**Conclusion: the mobile app is the most advanced client and should be the reference.** The backend's billing core (`payments`, `payment_methods`, `entitlements`, `subscription_packages` with `LIFETIME` support and `PaymentFinalizationService`) is solid and can be reused. ArifPay fits behind the existing `OnlinePaymentGatewayAdapter` interface.

### 1.2 Problems that affect this plan directly

1. **The server enforces no paywall.** `FreeUsageService.checkAccessOrThrow` and `checkMockTestAccessOrThrow` exist but nothing calls them. `categories.is_locked` is only checked in the UI. Anyone with a token can call every content endpoint.
2. **Translations are untyped JSONB** (`Map<String,Object> translations` on 10 tables). The server sends **every language** in every response, and each client picks a language with its own helper. The web app has about 8 copies of that logic.
3. **Grading happens only on the server.** Practice answers are posted one at a time and the server returns `correctOptionId`. This rules out offline practice as it stands.
4. **Flyway is disabled** (`spring.flyway.enabled: false`). It has two `V40` files, loose `fix_flyway*.sql` scripts, and the `languages` table is created by no migration.
5. **Secrets are committed:** `application.yml` default keys (ZeptoMail, AfroMessage, SMS Ethiopia, verify.et), `.env` in all three projects, `zey-drive-mobile/google-eas-service-account-key.json`, and a Sentry token in `zey-drive-mobile/notes.md`. **Rotate these before anything else.**
6. **Naming is mixed:** "Theory Spot", "HabeshaDrive", "Ethio Drive" and "Zey Drive" all appear. Java packages are `com.habeshadrive.theorytest`, the mobile package is `com.ethiodrive.app`, and the web package is `habeshadrive`.
7. **UK leftovers:** DVSA and Crown-copyright text (email footers, landing footer, acknowledgements, terms), a "Leeds, UK" address, `/icons/uk/*.svg`, UK mock-test defaults (50 questions, 86%, pass mark 43), USD and GBP defaults, Stripe in the privacy policy, so/ar locales with RTL support, and Eritrea's flag shown for Tigrinya.

### 1.3 The source material

`materials/` holds the Amharic driver-training manual, about 232 scanned pages, in 20 PDFs with **no text layer** (images only).

| Ch. | Topic (Amharic heading) | Relevant to |
|---|---|---|
| 1 | Traffic rules and regulations: signs, markings, lights, police and driver hand signals, speed limits, licence categories, offences and penalties | All licences, and the core of the exam |
| 2 | Driving behaviour and psychology (የማሽከርከር ስነ-ባህሪ) | All |
| 3 | Basic vehicle technology: parts, brakes including air brakes, maintenance, tyres | All. Air brakes only for heavy vehicles |
| 4 | Workplace safety and first aid | All |
| 5 | Information gathering and route planning | All, mainly commercial |
| 6 | Dry cargo loading and unloading | Freight (ደረቅ ጭነት) |
| 7 | Liquid cargo (fuel, tankers) | Liquid freight (ፈሳሽ ጭነት) |
| 8 | Passenger service and customer care | Public transport, taxi |
| 9 | Motorcycle driving | Motorcycle (ሞ) |
| 10 | Driving with and without trailers | Heavy and trailer |

**OCR status:**
- `materials/OCR/` has clean markdown for chapters 1 and 2, plus **116 cropped traffic-sign images** (53 warning, 37 regulatory, 6 mandatory, 9 priority, 11 informational).
- `zey-drive-mobile/assets/book-assets/` has markdown for **chapters 1–7**, including `3.x.md` at 231 KB.
- **Chapters 8, 9 and 10 are not transcribed yet.** The mobile app lists them as placeholders.

**Quality issues to fix while importing:**
- Ge'ez letters were misread as digits, for example `25ዐ` and `1ዐዐ`, where `ዐ` should be `0`.
- Notes say some tables need checking against the scan, for example the licence-category codes on p. 44.
- Image placeholders such as `ch01_sec01_img01` still need crops.

**The book itself has no question bank.** The trainer material in `materials/additionals/` does contain questions:

| File | What it is | Usable as |
|---|---|---|
| `የማሽከርከር ህግ(2).pdf`, 123 slides | Traffic-law deck: signs with meanings, rules, about 130 embedded questions | Questions for ch. 1, plus explanation source |
| `ቴክኒክ(1).pdf`, 204 slides | Vehicle-technology deck, about 240 questions | Questions for ch. 3 |
| `ስነ-ባህሪ(3)(1).pdf`, 91 slides | Driving-behaviour deck, about 240 questions | Questions for ch. 2 |
| `የስራ ላይ ደህንነት(2)(1).pdf`, 105 slides | Work-safety and first-aid deck, about 60 questions | Questions for ch. 4 |
| `የሞተር ክፍሎች.docx` | 17 engine-parts multiple-choice questions | Questions for ch. 3.1 |
| `ስነ ባህሪ.docx` | 32 open-ended behaviour questions | Rewrite as multiple choice for ch. 2 |

The counts are rough figures from a text scan, about 600 in all.

**Decided: we write our own questions.** The decks are used only as a **reference** for which facts the trainers think are worth testing. No deck question is copied, and they have no answer key in any case. Every question in the bank is written by us from the book. Chapters 5–10 have no deck questions to refer to at all.

**Chapters 6–10 are licence-specific.** The existing `licence_categories` model (ሞ, አ, ታ1/ታ2, ህ1/ህ2, ደ1…) can therefore decide **which chapters and questions each learner sees**.

---

## 2. Target architecture

```
                         ┌───────────────────────────── Admin (web backoffice) ─────────────┐
                         │ content and translation workbench · packages · payments · users  │
                         └───────────────┬──────────────────────────────────────────────────┘
                                         │
┌──────────────┐  publish  ┌─────────────▼─────────────┐  build   ┌──────────────────────────┐
│ PostgreSQL   │──────────▶│ Spring Boot API           │─────────▶│ Content packs on R2/CDN  │
│ (normalized  │           │  /content/manifest        │          │  zd-am-v42.sqlite.gz     │
│ translations)│◀──────────│  /sync/push · /sync/pull  │          │  media-v42.zip (WebP)    │
└──────────────┘  events   │  /license/lease (signed)  │          └────────────┬─────────────┘
                           │  /billing/* + ArifPay     │                       │ download once,
                           └─────────────▲─────────────┘                       │ then deltas
                                         │ when online                         │
                           ┌─────────────┴──────────────────────────────────────▼────────────┐
                           │ Mobile app (offline-first)                                       │
                           │  SQLite = source of truth · outbox of events · signed lease      │
                           │  grades locally · builds mock tests locally · reads book offline │
                           └──────────────────────────────────────────────────────────────────┘
```

**The main idea: the device holds everything it needs to work for weeks without a network.** The server stays the authority on *who has paid*, by issuing a short-lived signed **lease**. It is also the authority on *what happened*, by collecting usage events whenever the device comes online.

---

## 3. Offline-first design, with billing still tracked

### 3.1 What works offline

| Feature | Offline | Notes |
|---|---|---|
| Reading the book (all chapters, images, search) | ✅ | From the local content pack |
| Traffic signs browser | ✅ | |
| Question bank practice, with explanations and "read in book" links | ✅ | Graded on the device |
| Mock tests | ✅ | Built on the device from the config in the pack |
| Progress, history, flags, bookmarks | ✅ | Local first, synced later |
| Sign up and log in (phone OTP) | ❌ | Needs SMS and network. Guests can use the app immediately |
| Payment | ❌ | Needs network. Telebirr USSD push keeps the data needed to a minimum (§4.3) |
| Leaderboard | ⚠️ | Shows the last synced snapshot |

### 3.2 Content packs

- **Format (updated 2026-12-11):** a **gzipped JSON pack per language** (`packs/am/42.json.gz`; schema in `CONTRACT.md` §4). The app loads it into its local SQLite in a single transaction. JSON was chosen over a prebuilt SQLite file because it is simpler to build on the server and can be reused by a web PWA. It contains books, sections, questions, options, explanations, tips, traffic signs, licence categories, mock-test configs and question-to-section links, with text already resolved to one language plus an Amharic fallback. Media is a separate archive (WebP, about 10 KB per sign).
- **Estimated size:** under 1 MB of book text, about 1–2 MB for 1,500 questions, and about 3–6 MB of images, so **under 10 MB in total, around 3–5 MB compressed.**
- **Ship the Amharic pack inside the APK** so that the first launch works with no network at all. Many installs in Ethiopia are shared by Xender or SHAREit and never touch the Play Store.
- **Updates:**
  1. `GET /api/v1/content/manifest?lang=am` returns `{version, packUrl, sha256, size, mediaUrl, minAppVersion}`. The response is tiny and supports ETag/304.
  2. The client downloads the new pack from R2/CDN with a resumable range download over Wi-Fi or mobile data (the user chooses), checks the sha256, and swaps it in atomically. User data lives in a separate DB, so swapping the pack never touches it.
  3. Version 1 does **whole-pack swaps only**. Deltas (`/content/changes?since=41`) can come later if the packs grow; at this size, deltas are not worth the complexity yet.
- **Building packs:** an admin clicks "Publish". The backend bumps `content_releases.version`, an async job builds one pack per language whose content is ready (§6.5), and uploads it to R2.
- **Premium content:** the pack holds **all** content, and the app checks access against the lease (§3.3).
  - The book itself is a public training manual, so the valuable asset is the question bank.
  - Version 1: keep the pack in app-private storage and check the lease in the app.
  - If piracy becomes a real problem, encrypt the pack with SQLCipher (via `op-sqlite`) using a key released inside the lease.

### 3.3 Offline entitlement: a signed lease

The server issues a **signed licence token (lease)** for each device:

```json
{
  "sub": "user-uuid", "did": "device-uuid",
  "ent": [{ "pkg": "6_MONTH", "lc": ["AUTO"], "tr": true, "exp": "2027-06-11T00:00:00Z" }],
  "free": { "categoryIds": [101, 102], "mockTests": 1 },
  "iat": "2026-12-11T10:00:00Z",
  "nbf": "2026-12-11T10:00:00Z",
  "lease_until": "2026-12-25T10:00:00Z",
  "srv_time": "2026-12-11T10:00:00Z"
}
```

- **Signing:** Ed25519 with a server key, held in a KMS or secret store and **never** in git. The app ships the public key and verifies offline (for example with `@noble/ed25519`).
- **`lease_until`** is the earlier of the entitlement expiry and *now + the package's lease period*. The lease period is **set per package by the admin**. Defaults are 14 days for time-limited packages and 60 for lifetime; a system-wide default in `system_config` covers packages that leave it empty. The app renews the lease silently whenever it is online. Once the lease expires, premium features lock until the device reconnects; free features keep working.
- **Clock tampering:** the app stores `max(seen_time)`, taken from `srv_time` and the device clock. If the device clock moves more than 24 h behind that value, premium locks until the next online check. This also gets the lease "renewed" with a corrected time.
- **Device binding and sharing limits:** the `devices` table records each install (`device_uuid` in SecureStore, model, app version, first and last seen). Each package has a configurable `max_devices` (default 2). Logging in on a third device revokes the oldest. A revoked device keeps access only until its current lease expires, which bounds sharing to at most one lease period.
- **Payment finishes the loop.** When a payment succeeds, `PaymentFinalizationService` creates the entitlement. The poll or return to the app then calls `POST /license/lease`, and premium unlocks at once.

### 3.4 How users are tracked for billing and analytics

| Need | Mechanism |
|---|---|
| Who paid, for what and until when | `payments`, `entitlements` (existing) and `entitlement_leases` (new: lease id, device, issued_at, lease_until) |
| Who is using the app (even offline) | **Event outbox.** Each attempt, mock test, reading-progress change and flag is written locally with a client UUID, `occurred_at` and `device_id`, and sent in batches with `POST /sync/push` when online |
| Accounts shared across devices | `devices` and the device limit per package; the admin can see a user's devices |
| Free-tier abuse | **Free tier:** sample topics the admin marks `categories.is_free` (for example the first topic), plus **1 free mock test** (`free_usage_configs.free_mock_tests = 1`). Both are carried in the lease's `free` block. The free mock count is enforced on the device and checked against the server on sync. Guests get the same free tier, stored locally |
| Revenue reporting | Payments by package, channel and day. Active entitled users. Devices last seen within N days |

**Sync protocol (idempotent):**
```
POST /api/v1/sync/push
{ deviceId, lastPulledAt, events: [
   { id: "uuid", type: "PRACTICE_ATTEMPT", occurredAt, payload: { questionId, optionId, isCorrect, timeMs, sessionId } },
   { id: "uuid", type: "MOCK_TEST_COMPLETED", occurredAt, payload: { configId, answers:[...], durationSec } },
   { id: "uuid", type: "READING_PROGRESS", ... }, { type: "FLAG_SET" ... } ] }
→ { accepted: [...ids], rejected: [{id, reason}], serverTime, lease: "<jwt>" }   // a fresh lease comes back with every sync

GET /api/v1/sync/pull?since=<serverTime>   → flags, bookmarks and progress changed on other devices or the web
```
- The server **dedups on the event `id`** (`UNIQUE(client_event_id)`), **grades mock tests again** from the answers (the device result is only advisory, which protects the leaderboard), and writes to the existing `revision_attempts` and `mock_tests` tables with new columns `client_event_id`, `device_id`, `occurred_at`, `received_at`.
- Sync runs on app start, on return to the foreground, on regaining a connection (NetInfo) and after a mock test. It uses exponential backoff, batches of at most 200 events, and gzip.

### 3.5 Offline-first changes on the mobile side

- **Local DB:** `expo-sqlite` with Drizzle ORM, split into **two databases**: `content.db` (the replaceable pack) and `user.db` (attempts, outbox, progress, flags, bookmarks, lease, settings). FTS5 provides Amharic search over book sections and questions.
- **Data access:** read content through a repository layer over SQLite, not axios. React Query stays for online-only calls such as billing, profile and the leaderboard, and its cache is persisted for those.
- **First launch offline:**
  - Use the bundled default jurisdiction.
  - Create a **local guest identity** (a client UUID) and register it with the server in the background once online.
  - Stop wiping and re-creating guests when a refresh fails. Tell "offline" apart from "401 refresh rejected" (today `useJurisdictionFlow.attemptSessionRefresh` treats any error as a logout).
- **Practice:** a session is owned by the device. Questions come from `content.db`, filtered by licence category, topic, "wrong before" and "flagged". Grading happens on the device and writes an outbox event.
- **Mock tests:** port `MockTestGenerator` / `QuestionDistributionStrategy` to TypeScript. **Each new session draws a fresh random set** from the published bank, following the rules in §5.4. The distribution config ships in the pack. The timer and auto-submit stay as they are, and the result is written locally plus an outbox event.
- **UI states:** an always-visible connection chip ("Offline · last synced 3 days ago"), a **Downloads** screen (pack version, size, update button, Wi-Fi-only toggle), and a lease countdown when fewer than 3 days remain.

### 3.6 Web

**Recommendation:** make the web app the **admin backoffice, landing page and online practice**, and keep the deep offline work on mobile, since most Ethiopian learners use Android.

The web can follow later (Phase 7) with a real PWA that reuses the same content pack. The pack is SQLite, so it can run in the browser via `sql.js`/OPFS, or be exported as JSON into IndexedDB, with the same outbox and lease model. Doing this before mobile ships would double the offline work.

---

## 4. Billing: packages and ArifPay

### 4.1 Packages (mostly in place already)

`subscription_packages` already lives in the database and has `is_active`, activate/deactivate endpoints, `duration_months` and `LIFETIME` support. The changes needed are:

- **Drop** `UNIQUE (jurisdiction_id, period)`, so that several packages can share a period (promos, "6 months + translation").
- **Add:**
  - `sort_order`
  - `badge` (for example "Most popular")
  - `available_from` / `available_until`
  - `max_devices`
  - `offline_lease_days`
  - `licence_category_scope` (all licences, or specific ones such as a motorcycle-only package)
- **Drop `with_translation`** from `subscription_packages` and `entitlements`, along with every UI branch that reads it, including the web pricing page's "with/without translation" grouping. **Billing does not depend on language.** Every paying user gets every language that is enabled.
- Move `name` and `description` into **`subscription_package_translations`** (§6).
- Set the currency default to **ETB**, with `amount_minor` in santim.
- **Seed:** `1_MONTH`, `6_MONTH`, `1_YEAR` and `LIFETIME`, all editable, togglable and extendable from the admin.
- **Admin UI:** add a "Packages" screen to the backoffice, which does not exist yet. It needs create, edit, enable/disable, reorder, sale price and preview.
- **Prepaid periods, no auto-renew.** This fits ArifPay and local payment habits. Send renewal reminders by push and SMS 7 days and 1 day before expiry. A new purchase while access is still active extends from the current expiry; this logic already exists in `PaymentFinalizationService`.

### 4.2 ArifPay adapter

The backend already has the right shape: implement **`ArifPayGatewayAdapter implements OnlinePaymentGatewayAdapter`** and add `ARIFPAY` to `PaymentProvider`.

| Step | ArifPay call (from ArifPay's public Postman collections) |
|---|---|
| Create session | `POST {base}/api/checkout/session`, header `x-arifpay-key`. Body: `nonce` (= our `payment_reference`, unique), `phone`, `email`, `items[{name, quantity, price}]`, `successUrl`, `cancelUrl`, `errorUrl`, `notifyUrl`, `expireDate`, `lang` |
| Redirect | Open the returned `paymentUrl` in an in-app browser (`expo-web-browser`), and store the `sessionId` as `gateway_reference` |
| Notify | `notifyUrl` points to `POST /api/v1/webhooks/billing/arifpay`. **Treat the callback only as a trigger**: no signature scheme is documented, so never trust its body |
| Verify | `GET {base}/api/checkout/session/{sessionId}`, or `/api/verify/transaction?uuid=`, before calling `PaymentFinalizationService` |
| Reconcile | A scheduler, modelled on `VerifyEtActivePoller`, re-checks `pending` ArifPay payments every 1–2 min for 30 min, then hourly until `expireDate` |
| Return to app | `successUrl` is an HTTPS bridge page that deep-links to `zeydrive://payment/return?ref=…`. The app then polls `GET /billing/payments/{ref}` and requests a fresh lease |

**Telebirr direct (USSD push):** ArifPay has `POST /api/checkout/telebirr-ussd/transfer/direct`. The user types a phone number, approves the payment in the Telebirr prompt, and **never loads a web checkout page**. This is the best option on weak 2G/3G connections, so make it the default method on Android. Keep the hosted checkout for CBE, M-Pesa, cards and the rest.

**Keep** the manual-transfer and verify.et flow as a fallback channel, and **disable** Chapa through `payment_methods.is_active`. The database allows only one active online method.

**Confirm with ArifPay before coding:**
- The production base URL (the collection lists `gateway.arifpay.net` but says to confirm it)
- The webhook payload schema
- Whether a signature header exists
- The session-status field name
- The allowed `lang` values (does it support Amharic?)

The sandbox is `gateway.arifpay.org` with `/api/sandbox/c2b/session`, and has `x-arifpay-sim-mode: SUCCESS|FAIL` for testing.

### 4.3 Server-side enforcement (missing today)

- Add a `@RequiresEntitlement` aspect, or call `FreeUsageService.checkAccessOrThrow` explicitly, on: online practice endpoints, mock-test generation, `/content/pack` downloads of premium packs (if packs are ever split), and `POST /license/lease` (which decides what the lease contains).
- Replace `categories.is_locked` with `categories.is_free`, which reads more naturally: everything is premium unless marked free. Enforce it on the server too.

---

## 5. Content: reading material and question bank

### 5.1 New reading-material model

Replace the hand-typed `books.ts` with data stored in the database:

```
books(id, code, sort_order, is_active)                               -- e.g. "ch01"
book_sections(id, book_id FK, parent_id FK NULL, number VARCHAR(20),  -- "1.1.3.2"
              sort_order, is_premium BOOL, is_active)
book_section_licence_categories(section_id FK, licence_category_id FK) -- chapters 6-10 only for the licences they cover
book_section_translations(id, section_id FK, language_id FK, title, body_md TEXT,
              status, source_hash, updated_at, UNIQUE(section_id, language_id))
media_assets(id, r2_key, mime, width, height, sha256, alt_text_key)   -- shared by books, questions and signs
question_sections(question_id FK, section_id FK)                      -- "Read more about this" and topic progress
```

- **Format:** the body is a constrained Markdown dialect (headings, lists, tables, `![](media:sign_1)`, `> note`). It maps one-to-one onto the mobile app's existing `ContentBlockRenderer` block types, which can be reused.
- **Reading progress and bookmarks** go in `user.db` and are synced (§3.4). Today they live only in memory, even though the UI says "Track your progress".

### 5.2 Material ingestion pipeline (one-off scripts, kept in `tools/content-import/`)

1. **Finish OCR for chapters 8, 9 and 10** with the same process used for chapters 1–7.
2. **Normalize the text:** fix `ዐ`→`0` when it sits inside digit runs, use `።` consistently, collapse duplicate sentences (for example chapter 2.1 has a repeated sentence), and resolve the "verify against scan" notes by hand.
3. **Images:** crop the `IMAGE PLACEHOLDER` regions from the scans, or redraw diagrams (some redraws already exist in `OCR/3 and 3.1/`). Convert to WebP. Map the 116 cropped signs to `traffic_signs` records, with the description taken from the tables in §1.1.
4. **Import** the markdown into `books`, `book_sections` and `book_section_translations` (am) with an idempotent importer keyed on the section number.
5. **Proofread** in the admin preview with an Amharic reviewer, then publish.

### 5.3 Question format and schema

The Ethiopian exam format: **one question, usually 4 options, exactly one correct answer**. Some questions are **true/false**, with 2 options.

**The maximum number of options is configurable:** `system_config` key `question.max_options`, default **4**, hard cap **5**. The option labels are ሀ ለ ሐ መ ሠ. The admin form, the server checks and the device UI all read the same setting, which ships in the content pack.

```
questions (+ question_type VARCHAR(20) CHECK IN ('SINGLE_CHOICE','TRUE_FALSE'),
           + status draft|in_review|published, + difficulty 1..3,
           + shuffle_options BOOLEAN DEFAULT TRUE,   -- FALSE when an option refers to others ("ሀ ና ለ", "ሁሉም")
           + source_ref VARCHAR(120),               -- e.g. "book:1.2.1" or "deck:ቴክኒክ:p34:q12"
           + media_asset_id FK NULL)                -- the sign image for "what does this sign mean?"
```

The server checks on save, and the admin form checks too:
- SINGLE_CHOICE has 2 to `question.max_options` options; TRUE_FALSE has exactly 2 (እውነት / ሀሰት).
- Exactly one option has `is_correct`.
- Option text is unique within a question.
- A published question has an explanation and at least one `question_sections` link.

**Writing rules (all questions are our own):**
- Every question is based on a specific fact in a book section, recorded in `source_ref` and `question_sections`.
- **Combination options** ("ሀ ና ለ", "ሁሉም", "መልስ የለም"): allowed, because the real exam uses them, but they set `shuffle_options = false` so that the letters they refer to don't move.
- **Wrong options** come from neighbouring facts in the same section, for example other speed limits or other sign meanings, so they are believable but clearly wrong according to the book.
- **Explanations:** written in our own words from the book section. Summarize and reorder; don't copy paragraphs. Each explanation links to its book section ("📖 §1.2.1").

### 5.4 Topics, coverage and mock-test randomization

**The bank is organized by topic.** `categories` holds two levels, and each topic is linked to book sections through `category_sections`. Proposed tree:

| Topic (level 1) | Subtopics (level 2) | Book |
|---|---|---|
| Traffic signs | Warning (53), regulatory (37), mandatory (6), priority (9), informational (11) | 1.1.1–1.1.2 |
| Road markings and traffic lights | Lines, markings, vehicle and pedestrian lights, police hand signals, driver hand signals | 1.1.3–1.1.4 |
| Traffic rules | Speed limits, right of way and junctions, emergency vehicles, stopping and parking, lights, following distance, turning and reversing, weights and dimensions | 1.2 |
| Road use | Pedestrians, animals, roadside repairs | 1.3 |
| Licences and penalties | Categories, obtaining and renewal, suspension, offences and penalties | 1.4 |
| Driving behaviour | (subtopics by section) | 2 |
| Vehicle technology | Engine, power train, brakes, air brakes, maintenance, tyres | 3 |
| Work safety and first aid | | 4 |
| Route planning | | 5 |
| Dry cargo · Liquid cargo · Passenger service · Motorcycle · Trailers | | 6–10, each shown only for the licence categories it applies to |

**Coverage is measured, not guessed.**
- Each book section gets a **target question count** based on its length and its number of distinct facts: each table row, each numbered rule, each sign.
- The minimums: **every one of the 116 signs** gets at least one image-based question; every speed-limit table cell, licence category and offence class is asked about at least once; every section has at least 3 questions.
- A backoffice **Coverage** report lists sections against their target, showing them red, amber or green, and makes gaps visible in each topic. Extraction is finished for a section only when it is green.
- **Sources:** every question is written by us from the book, including about 200 sign questions. The trainer decks only help choose which facts to test (§1.3).

**Mock test, a new random draw for every session:**
- `mock_test_configs`, one per licence category, are **all set in the admin**:
  - `total_questions`
  - `duration_minutes`
  - `pass_mark` (or `pass_percentage`)
  - `topic_weights`, a JSON map of topic to share, defaulting to the share of published questions in each topic
  - `avoid_recent_sessions` (default 2)
- Seed placeholder values and drop the UK defaults (50 / 86% / 43). You enter the real numbers in the admin.
- **The algorithm**, which is shared logic run on the device offline and on the server for the web:
  1. Take the published questions available to the licence category.
  2. Work out how many questions each topic gets from `topic_weights`, using largest-remainder rounding.
  3. Within each topic, draw at random without replacement, preferring questions **not seen in the user's last N mock tests**. When the bank runs short, fall back to any question.
  4. Shuffle the question order. Shuffle the options too, unless `shuffle_options = false` or the question is TRUE_FALSE.
  5. Store the drawn question ids and option order with the session, so it can be resumed and graded again on the server.

### 5.5 Who produces the content, and when

As you decided, extraction and authoring come **at the end**, after the platform work. They run **one part at a time**, in the order of the book's sections (§10, Phase 8).

For each part:
1. OCR and normalize the section text. The decks whose text layer lost its spaces need OCR again.
2. Import the section into the book.
3. Write questions for every fact in the section until its Coverage status is green, checking the trainer decks for anything missed.
4. Write the explanations.
5. Map the signs and images.
6. **An Amharic reviewer approves the part**, and it is published.

Each part is a self-contained batch, so a reviewer can work through it in one sitting.

---

## 6. Translation redesign: from JSONB to translation tables

### 6.1 Schema pattern

Each translatable entity gets its own `<entity>_translations` table, with foreign keys to the entity and to `languages`. **All text, Amharic included, lives in the translation tables.** The base table keeps only language-neutral data (foreign keys, flags, order, assets, `is_correct`).

```sql
-- Languages: widen code for BCP-47 and add enablement flags
ALTER TABLE languages ALTER COLUMN code TYPE VARCHAR(10);
ALTER TABLE languages
  ADD COLUMN is_source        BOOLEAN NOT NULL DEFAULT FALSE,   -- 'am' = true
  ADD COLUMN is_ui_enabled    BOOLEAN NOT NULL DEFAULT FALSE,   -- shown in the app's language menu
  ADD COLUMN is_content_enabled BOOLEAN NOT NULL DEFAULT FALSE, -- packs are built for it
  ADD COLUMN sort_order INT NOT NULL DEFAULT 0;
-- seed: am (source, enabled), en, om, ti (present, disabled)

CREATE TABLE question_translations (
  id            BIGSERIAL PRIMARY KEY,
  question_id   BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  language_id   BIGINT NOT NULL REFERENCES languages(id),
  question_text TEXT   NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'draft',  -- draft | machine | reviewed | published
  source_hash   CHAR(64),        -- hash of the Amharic text this row was translated from
  translated_by UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_question_translation UNIQUE (question_id, language_id)
);
CREATE INDEX idx_question_translations_lang ON question_translations(language_id, status);
```

**Tables that get translation tables:**

| Entity | Translation table | Translated fields |
|---|---|---|
| `questions` | `question_translations` | `question_text` |
| `options` | `option_translations` | `text` |
| `explanations` | `explanation_translations` | `body` |
| `tips` | `tip_translations` | `content` |
| `categories` | `category_translations` | `name`, `description` |
| `licence_categories` | `licence_category_translations` | `name`, `description` |
| `traffic_sign_categories` | `traffic_sign_category_translations` | `name`, `description` |
| `traffic_signs` | `traffic_sign_translations` | `name`, `description` |
| `book_sections` (new) | `book_section_translations` | `title`, `body_md` |
| `subscription_packages` | `subscription_package_translations` | `name`, `description`, `features_md` |
| `countries`, `jurisdictions` | Leave them alone. With one country they are not worth it; hide them from the UI instead (§8.3) | |

**Why one table per entity rather than a single generic `translations(entity_type, entity_id, ...)` table:**
- Real foreign keys with `ON DELETE CASCADE`.
- Typed columns, with `NOT NULL` where the field requires it.
- Simple joins and indexes.
- The pack builder can run plain SQL.

### 6.2 Migration from JSONB

**Decided: start clean** (see §8.1). The new tables go straight into the new baseline, so no data migration is needed. The SQL below is kept only for reference, in case existing content from a running database ever needs importing:

```sql
INSERT INTO question_translations (question_id, language_id, question_text, status)
SELECT q.id, l.id, q.question, 'published'                    -- base column = Amharic source
FROM questions q JOIN languages l ON l.code = 'am';

INSERT INTO question_translations (question_id, language_id, question_text, status)
SELECT q.id, l.id, t.value->>'question', 'reviewed'
FROM questions q
CROSS JOIN LATERAL jsonb_each(q.translations) t
JOIN languages l ON l.code = t.key
WHERE t.key <> 'am' AND t.value->>'question' IS NOT NULL
ON CONFLICT (question_id, language_id) DO NOTHING;
-- repeat for each entity; then, in a later release: ALTER TABLE questions DROP COLUMN translations, DROP COLUMN question;
```

### 6.3 JPA and API

- **Entities:** `Question` gets `@OneToMany(mappedBy="question", cascade=ALL, orphanRemoval=true) @BatchSize(50) Set<QuestionTranslation> translations`. Remove `JsonBinaryType` and `Map<String,Object>`.
- **Language resolution:** a `ContentLanguageResolver` reads `?lang=` first, then `Accept-Language`, then the user's preference, then falls back to `am`, and limits the result to `languages.is_content_enabled`.
- **Fallback for each item:** use the requested language if it exists and is published; otherwise use Amharic, and mark the item `"fallback": true` in the DTO so the UI can show a small "shown in Amharic" hint.
- **Public DTOs carry resolved strings only** (`text`, not translation maps), which cuts payloads by up to 4×. Delete the client-side `getTranslatedText` helpers.
- **Admin API:**
  - `GET /admin/questions/{id}/translations` returns every language with its status and an `isStale` flag. A translation is stale when `source_hash` differs from the hash of the current Amharic text.
  - `PUT /admin/questions/{id}/translations/{lang}` saves one language.
  - `GET /admin/translations/coverage` returns the percentage published per language and entity.
- **Content packs** are built per language using the same fallback rule.

### 6.4 Adding Afaan Oromo, Tigrinya or English later

1. Set `languages.is_ui_enabled = true` once the UI strings file `messages/om.json` / `locales/om.json` is complete.
2. Use the **translation workbench** in the backoffice: Amharic and the target language side by side, filters for "missing" and "stale", and an optional machine-translation draft saved with `status='machine'` that a human must review before it is published.
3. When coverage reaches a threshold (for example 95% of published questions plus the book), set `is_content_enabled = true`. The next publish then builds `zd-om-vN.sqlite`.
4. On the device, downloading another language pack is optional, so users download only the languages they need.

### 6.5 UI locale clean-up

- **UI locales:** `am` (default), `om`, `ti`, `en`. **Remove `so` and `ar`, and all RTL code paths**, because every target language is written left to right.
- **Fonts:** bundle **Noto Sans Ethiopic** (or Abyssinica SIL) on mobile with `expo-font`, and load it on the web with `next/font`. Increase line height (about 1.6) for Ge'ez script.
- **Flags:** do not use a country flag for a language. Showing Eritrea's flag for Tigrinya would offend users in Tigray, so show language names in their own script (አማርኛ, Afaan Oromoo, ትግርኛ, English).
- **Ethiopian calendar** (optional but valued): show subscription expiry and history dates in the Ethiopian calendar when the UI is in Amharic, Tigrinya or Afaan Oromo.

---

## 7. UI polish

### 7.1 Mobile (primary)

**Design system first:**
- One token source (colours, spacing, radius, type scale), with NativeWind classes only.
- Remove the roughly 327 hard-coded hex colours and the 375 inline style objects.
- Use a single icon set (lucide).

**Home dashboard:**
- "Continue where you left off"
- An exam-readiness score per topic
- Daily goal and streak
- Offline/sync chip
- Licence category switcher

**Practice:**
- Large tap targets for low-end phones
- Instant correct/wrong feedback with the explanation
- A **"📖 Read in book §1.1.3"** deep link
- "Practise my mistakes" and "Flagged" modes

**Mock test:**
- A question-navigator grid, flag-for-review, and a review screen before submitting
- A result breakdown by topic, with links into the book

**Reader:**
- Table of contents with per-chapter progress
- Font-size control, bookmarks, Amharic search (FTS5)
- Images that open full screen with pinch-zoom

**Paywall:**
- Package cards from the API, highlighting the badge and sale
- Telebirr first, and a clear "works offline for N days" line
- A friendly pending state while payment is being confirmed

**Code clean-up:**
- Split the large screens (`PaywallScreen` 1,075 lines, `MockTestResults` 925, `MockTestScreen` 820).
- Move screen-level API calls into repositories and hooks.
- Delete the dead `revenueCatService.ts` and the unused `expo-av`.
- Translate the hard-coded English screens (privacy, terms, account deletion, acknowledgements).

**Performance on budget Android:**
- Use FlashList for long lists.
- Use WebP images at the size they are displayed.
- Defer heavy animations.
- Test on a 2 GB RAM device.

### 7.2 Web

**Fix what is broken:**
- Replace the Stripe checkout with the `/billing/*` flow used by mobile.
- Fix the 39 `useRouter` calls that drop the locale prefix.
- Fix the paywall redirect, which has no locale.
- Fix the PWA shortcuts that point to pages that don't exist.

**Clean up:**
- Merge the two `:root` / `.dark` token sets and keep one font stack plus Noto Sans Ethiopic.
- Actually use the shadcn components.
- Remove 69 `console.log` calls, the commented-out blocks, the Telegram Mini App code and the `test-store` page.

**Backoffice additions:**
- Packages
- Payments
- Translation workbench and coverage
- Book/section editor with preview
- Question review queue
- Content-release publishing
- Devices per user

---

## 8. Housekeeping

### 8.1 Repositories and migrations

- **Rotate every committed secret**, then add `.env*`, `*service-account*.json` and `notes.md` secrets to `.gitignore`, and purge them from git history.
- **Flyway, starting clean (decided):**
  1. Move `V1`–`V58` and the root `fix_*.sql` / `restore_flyway_history.sql` scripts to `docs/legacy-migrations/`, for reference only.
  2. Write a new `V1__baseline.sql`. It is the current schema with the JSONB translation columns replaced by translation tables (§6), the Stripe/RevenueCat remains, `with_translation` and the UK seed data dropped, and all the §5 and §3 tables added.
  3. Put seed data in `V2__seed_ethiopia.sql`: the Ethiopia jurisdiction, the languages, ETB packages, the ArifPay payment method, licence categories, a placeholder mock config, and the free-usage config.
  4. Turn Flyway on (`enabled: true`, `validate-on-migrate: true`) and test it against an empty Docker Postgres in CI.
  5. Remove `JsonBinaryType` translation mappings and hypersistence where it is no longer needed. Asset JSONB columns can move to `media_assets` foreign keys at the same time.
- **One brand name everywhere:** Java packages `et.zeydrive.*` (optional, but cheap to do now), the app id, the web package, the email templates, the store listings and the Sentry org.

### 8.2 UK and other leftovers to remove

- DVSA and Crown-copyright text: email footers, landing page, acknowledgements, terms, messages
- The "Highway Code" string
- The Leeds address and "Made in UK" line
- `/icons/uk/*`
- GBP, USD and EUR in the currency map
- Stripe mentions in the privacy policy and cookies page
- `V2__seed_sample_data.sql` (GB, US, CA and mph data)
- The empty Stripe/RevenueCat/Google Play Java files and outdated docs (`REVENUECAT_INTEGRATION.md`, `frontend_subscription_change.md`, `project_context.md` payment section)
- Unused dependencies: keycloak-admin-client, amqp, querydsl, hateoas, hibernate-spatial and `@ducanh2912/next-pwa`, unless `next-pwa` is adopted for Phase 7

### 8.3 Simplify the jurisdiction model

Keep the tables, because they are cheap and allow for future regional rules such as Addis Ababa vs Oromia transport bureaus. Seed **one jurisdiction, Ethiopia**, auto-select it, and **hide the selection and "Manage jurisdictions" screens.**

---

## 9. Decisions (confirmed 2026-12-11) and open risks

| # | Topic | Decision |
|---|---|---|
| 1 | Database | **Start clean**: new Flyway baseline (§8.1) |
| 2 | Exam format | One correct answer; true/false allowed. **Maximum options configurable** (default 4, cap 5). Mock test question count, time limit and pass mark are **configurable** per licence category (§5.3–5.4) |
| 3 | Question source | **We write our own questions** from the book until coverage is complete. The `additionals/` decks are reference only (§1.3, §5.4) |
| 4 | Translation and billing | **Billing does not depend on language.** `with_translation` is removed (§4.1) |
| 5 | Lease and devices | Configurable per package. Defaults: 14 days (time-limited), 60 days (lifetime), 2 devices (§3.3) |
| 6 | Free tier | Sample topics marked free (the first topic, traffic signs) plus **1 free mock test** (§3.4). **Reading material is mostly paid:** only about one chapter is free. Seeded as chapter 2 (driving behaviour), and every locked section shows its first paragraph as a teaser. The admin can change this per book or section |
| 7 | iOS | **In scope.** Keep Apple sign-in, which the App Store requires when Google sign-in is offered |
| 8 | Content rights | Explanations are written in our own words and reordered from the material. Content work is done **one part at a time, at the end** (§5.5) |

| 9 | Store billing | Apple and Google in-app billing don't support payments in Ethiopia, so **ArifPay is the only payment channel** on Android, iOS and web. Entitlements keep a `provider` column, so store billing could be added later if the app launches in other markets |

### Open items

1. **ArifPay details** to confirm with ArifPay: the webhook format and signature, the production host, the session-status field, and the supported `lang` values (§4.2).

---

## 10. Phased delivery plan

Sizes: S ≈ up to 1 week, M ≈ 1–3 weeks, L ≈ 3–6 weeks (one developer).

| Phase | Scope | Size | Depends on |
|---|---|---|---|
| **0. Foundations** | Rotate secrets. Git hygiene. **Clean Flyway baseline and Ethiopia seed** (§8.1). Rebrand. Remove UK leftovers (§8.2). Single jurisdiction. Remove so/ar/RTL. Add Ethiopic fonts | M | — |
| **1. Translation tables** | Translation tables in the baseline (§6.1), JPA entities, `ContentLanguageResolver`, resolved DTOs, admin translation endpoints, update both clients to resolved strings | M | 0 |
| **2. Content model** | `books` / `book_sections` / `media_assets` / `question_sections` / `category_sections`. Question type, status, validation and `shuffle_options` (§5.3). Topic tree. Importer tooling. Backoffice book editor, question review queue and **Coverage report**. Configurable mock configs and the **random draw algorithm** (§5.4), server version. Tested with a small sample (§1.1 signs) | L | 1 |
| **3. Billing** | Package table changes and translations, removal of `with_translation`, backoffice Packages and Payments screens, `ArifPayGatewayAdapter` with webhook, verify and reconcile, Telebirr USSD direct, deep-link return, server-side enforcement with `is_free` topics and 1 free mock (§4.3), `devices` table | M | 0, ArifPay credentials |
| **4. Offline core (mobile)** | `content_releases` and the pack builder job, `/content/manifest`, lease signing and `/license/lease`, `/sync/push` and `/sync/pull`, idempotent event ingestion and re-grading. Mobile: expo-sqlite + Drizzle, two DBs, bundled Amharic pack, local guest, repositories, device-side practice and **random mock draw**, outbox sync, NetInfo, lease checks, Downloads screen | L | 1, 2, 3 |
| **5. Mobile UI polish** | Design tokens, the new home, practice, mock, reader and paywall screens (§7.1), screen splitting, performance work | M–L | 4 (can overlap) |
| **6. Web refresh** | Billing flow fix, routing and locale fixes, token and font clean-up, backoffice additions (§7.2), translation workbench | M | 1, 3 |
| **7. Web PWA offline** (optional) | Same pack, lease and outbox on IndexedDB/OPFS, plus a service worker that caches the app shell for every locale | M | 4 |
| **8. Content extraction, one part at a time** | Run §5.5 for each part, in order: 1.1 signs → 1.1.3–1.1.4 markings and lights → 1.2 rules → 1.3–1.4 road use and licences → 2 behaviour → 3 vehicle technology (3.1–3.6) → 4 safety → 5 route planning → 6 → 7 → 8 → 9 → 10. Each part ends with a reviewed, published release and a green Coverage report | L (ongoing) | 2 |
| **9. Hardening and launch** | Field tests on budget Android over 2G/3G and in airplane mode for several days. Clock-tamper and lease-expiry tests. ArifPay sandbox, then production smoke test. Load test on sync. Store listings in Amharic (Play and App Store). APK sideload distribution check | M | all (can launch once chapters 1–4 are published) |

**Testing priorities, in order:**
1. A lease that has expired or been tampered with **always** locks premium features, and **never** locks free features or user data.
2. Sync is idempotent: replaying a batch must not create duplicates.
3. A payment that succeeds while the device is offline unlocks the app on the next connection.
4. Swapping the pack never corrupts `user.db`.
5. ArifPay webhook spoofing has no effect, because only the status fetch grants access.

---

### Appendix A: new and changed tables at a glance

```
languages (+is_source, is_ui_enabled, is_content_enabled, sort_order, code VARCHAR(10))
*_translations (one per translatable entity, FK → entity + languages; UNIQUE(entity_id, language_id))
books, book_sections, book_section_licence_categories, media_assets, question_sections, category_sections
questions (+question_type SINGLE_CHOICE|TRUE_FALSE, status, difficulty, shuffle_options, source_ref,
           media_asset_id, author_id, reviewer_id; −translations JSONB)          options: 2..max_options (default 4, cap 5), exactly 1 correct
categories (+is_free replaces is_locked; two-level topic tree)
mock_test_configs (total_questions, duration_minutes, pass_mark, topic_weights JSONB, avoid_recent_sessions; all admin-editable)
mock_tests (+drawn question ids and option order per session)
free_usage_configs (free_mock_tests = 1)
content_releases (version, published_at, published_by, notes)
content_packs (release_id, language_id, r2_key, sha256, size_bytes, built_at)
subscription_packages (+sort_order, badge, available_from/until, max_devices, offline_lease_days,
                       licence_category_scope; −UNIQUE(jurisdiction_id, period); −with_translation; currency ETB)
entitlements (−with_translation)
devices (id, user_id, device_uuid, platform, model, app_version, first_seen, last_seen, revoked_at)
entitlement_leases (id, user_id, device_id, issued_at, lease_until, revoked_at)
revision_attempts / mock_tests (+client_event_id UNIQUE, device_id, occurred_at, received_at)
sync_batches (id, device_id, received_at, event_count, accepted, rejected)
payment_methods (+ARIFPAY online method; CHAPA inactive)
```

### Appendix B: new endpoints

```
GET  /api/v1/content/manifest?lang=am                 (public, ETag)
POST /api/v1/license/lease                            (auth; body: deviceId) → signed lease
POST /api/v1/devices/register                         (auth)
POST /api/v1/sync/push        GET /api/v1/sync/pull   (auth)
POST /api/v1/webhooks/billing/arifpay                 (trigger only; verify via status fetch)
POST /api/v1/billing/payments  { packageId, method: "ARIFPAY_CHECKOUT" | "ARIFPAY_TELEBIRR_USSD", phone? }
GET  /api/v1/admin/translations/coverage
GET/PUT /api/v1/admin/{entity}/{id}/translations[/{lang}]
POST /api/v1/admin/content/releases                   (publish → build packs)
CRUD /api/v1/admin/books, /admin/book-sections
```
