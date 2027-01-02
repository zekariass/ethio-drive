# Zey Drive: handbook for a new developer or DevOps engineer

This is the one document to read first if you are taking over Zey Drive and know nothing about it. It explains what the product is, how the code is laid out, how the parts talk to each other, how to run everything locally, how production is set up and deployed, how the mobile app is released, where every secret lives, and what is unfinished or risky.

Written 2026-12-23. Facts that change often (release numbers, counts, open items) are marked "at the time of writing": check them against the live system and `WORKLOG.md`.

> **The GitHub repository is public.** Never commit a secret, password, private key, `.env` file or service-account key. This handbook names variables and file locations only, never their values.

> **Looking for how to do something** (deploy, roll back, import content, publish a release, restore a backup, add a staff member …)? Go straight to [§19 Step-by-step procedures](#19-step-by-step-procedures-runbooks). The other sections explain how things work.

---

## Contents

1. [The product in one page](#1-the-product-in-one-page)
2. [Repository map](#2-repository-map)
3. [Architecture and data flows](#3-architecture-and-data-flows)
4. [Environments, URLs and outside services](#4-environments-urls-and-outside-services)
5. [Local development setup](#5-local-development-setup)
6. [Backend (`zey-drive-be`)](#6-backend-zey-drive-be)
7. [Website and backoffice (`zey-drive-fe`)](#7-website-and-backoffice-zey-drive-fe)
8. [Mobile app (`zey-drive-mobile`)](#8-mobile-app-zey-drive-mobile)
9. [Learning content (`zey-drive-content`)](#9-learning-content-zey-drive-content)
10. [Production server and deployment](#10-production-server-and-deployment)
11. [Releasing the mobile app](#11-releasing-the-mobile-app)
12. [Secrets and keys inventory](#12-secrets-and-keys-inventory)
13. [Running the business: backoffice tasks](#13-running-the-business-backoffice-tasks)
14. [Known issues, risks and open decisions](#14-known-issues-risks-and-open-decisions)
15. [Which documents to trust](#15-which-documents-to-trust)
16. [Working conventions](#16-working-conventions)
17. [Handover checklist (accounts and access)](#17-handover-checklist-accounts-and-access)
18. [Glossary](#18-glossary)
19. [Step-by-step procedures (runbooks)](#19-step-by-step-procedures-runbooks)

---

## 1. The product in one page

**Zey Drive** (Amharic: ዜይ ድራይቭ) helps people in Ethiopia prepare for the written (theory) part of the driving licence exam.

- **Learners** read the official driver-training book (rewritten in our own Amharic), practise questions by topic, learn the traffic signs, and take timed mock tests.
- **Platforms:** an Android app (main channel; iOS is planned but not live), and a website at `www.zeydrive.com` that offers the same learning plus the staff **backoffice**.
- **Language:** content is **Amharic only** today. The app and website interface is available in Amharic (default), Afaan Oromo, Tigrinya and English. The data model supports translated content (per-entity translation tables), but only Amharic content is published.
- **Offline first.** Most learners use low-end Android phones on poor connections. The app ships with the whole content pack inside it, works without internet, records activity locally and syncs later. Paid access works offline through a signed, time-limited **lease**.
- **Business model:** a free tier plus paid packages (1 month, 6 months, 1 year, lifetime), priced in Ethiopian birr. Payment is either online through **ArifPay** (not switched on yet: no keys) or a **direct bank / Telebirr transfer** whose receipt is checked automatically by **Veritas** or reviewed by an admin. Google Play billing is not used (Play billing is not available in Ethiopia).
- **Free tier (at the time of writing):** book sections 1.1 and 1.1.x, the warning-signs practice topic, the 53 warning signs, and one mock test. Everything else needs a paid package.
- **Content size (at the time of writing):** 10 chapters, 213 book sections, about 3,692 published questions, 165 traffic signs, 52 practice topics, 7 licence categories (4 more switched off).
- **Content rule:** the official book is the **only** source. Questions and text are written in our own words from the book; no outside regulations are added.

**Status at the time of writing (2026-12-23):**

- Backend and website are **live** on one VPS since 2026-12-21.
- Android app 1.0.0 (versionCode 3) is on the Google Play **internal testing** track (submitted 2026-12-22). Version 1.0.2 (versionCode 5) followed on 2026-12-25 1.0.3 (versionCode 6) on 2026-12-26 1.0.4 (versionCode 7), 1.0.5 (versionCode 8) and 1.0.6 (versionCode 9) on 2026-12-28, 1.0.7 (versionCode 10) on 2027-01-02.
- Production content release is **v10** (2026-12-27).
- Online payment (ArifPay) is off; manual transfer with Veritas is on.

**History you will see in the code:** the project was forked from a UK driving-theory product, then renamed Habesha Drive, then Ethio Drive, then Zey Drive. That is why the Java package is `com.habeshadrive.theorytest`, the Sentry organisation is `habesha-drive`, the app still accepts the `ethiodrive://` link scheme, and the GitHub repo is called `ethio-drive`. Do not rename these casually (see [§14](#14-known-issues-risks-and-open-decisions)).

---

## 2. Repository map

One Git monorepo, branch `main`, remote `https://github.com/zekariass/ethio-drive.git` (public).

```
ZEY DRIVE/
├── HANDBOOK.md            ← this file
├── ADMIN_MANUAL.md        every backoffice page step by step, for admins and staff (pictures in docs/admin-manual/)
├── CONTRACT.md            the technical contract shared by backend, web and app (formats, APIs, algorithms)
├── IMPLEMENTATION_PLAN.md the original plan (2026-12-11) and its phases
├── WORKLOG.md             dated log of everything done and decided: read the last entries
├── ISSUES.md              backlog of known problems, by area
├── zey-drive-be/          backend: Spring Boot 3.4, Java 21, PostgreSQL, Flyway
├── zey-drive-fe/          website + backoffice: Next.js 16, React 19, next-intl, Tailwind 4
├── zey-drive-mobile/      app: Expo SDK 54, React Native 0.81, SQLite, offline first
├── zey-drive-content/     the learning content as files (YAML + Markdown + images): source of truth
├── deploy/                production stack: docker-compose, Caddy, scripts (setup, backup, push)
├── store-assets/play/     Google Play screenshots and the scripts that make them
├── store-assets/brand/    The logo, and draw_brand.py that makes every icon and banner from it
├── _handoff/              reports from the build phase, content review lists, the content-work handover
├── materials/             (git-ignored except 20 transcriptions) scans of the printed book
├── .devdb/                (git-ignored) local PostgreSQL data folder and start/stop scripts
└── _backup/               (git-ignored) archives and old per-repo .git folders
```

Stray `hs_err_pid*.log` / `replay_pid*.log` files at the root are old JVM crash dumps (git-ignored); they can be deleted.

---

## 3. Architecture and data flows

### 3.1 Overview

```
                       ┌───────────────────────── one VPS (Ubuntu, Docker) ─────────────────────────┐
  Android app  ──HTTPS──►  Caddy (80/443, Let's Encrypt)                                            │
  (offline SQLite)     │     ├── api.zeydrive.com ──► backend  (Spring Boot, :8085) ──► db (Postgres 17)
                       │     ├── www.zeydrive.com ──► web      (Next.js,   :3000)        (no public port)
  Browser ─────HTTPS──►│     └── zeydrive.com     ──► redirect to www                    │
                       │   backend stores media + content packs in the `media` Docker volume │
                       │   nightly pg_dump ──► deploy/backups ──► Cloudflare R2 (off-server) │
                       └────────────────────────────────────────────────────────────────────┘
  Outside services used by the backend: ZeptoMail (email), SMS Ethiopia (SMS codes), Veritas (receipt checks),
  ArifPay (online payments, not yet keyed), Google (ID-token check for Google sign-in).
  Outside services used by the app: Google Sign-In, Sentry (crash reports), Expo EAS (builds), Google Play.
```

### 3.2 How content gets from the book to a phone

1. Authors edit files in `zey-drive-content/` (book sections in Markdown, questions in YAML, signs, topics, media).
2. The **importer** (the backend jar run with the `import` profile) validates the folder and upserts it into PostgreSQL. It never deletes; to retire something, set `active: false`. Staff can also edit content in the **backoffice**, which writes straight to the database.
3. An admin **publishes a release** (Backoffice → Content → Releases). The backend builds a gzipped JSON **content pack** per content language (`packs/am/<version>.json.gz`) with a sha256 and a media list.
4. Phones call `GET /api/v1/content/manifest?lang=am` (every 12 hours, Wi-Fi only by default), download a newer pack and changed media, check the sha256, and swap it in atomically.
5. Before each app store build, the newest production pack is also **bundled into the app** (`zey-drive-mobile/assets/content/pack-am.zdpack`) so a fresh install works offline from the first launch.

Release numbers are per database: production is at v6, the developer database was at v24. A phone only ever moves to a **higher** pack version.

### 3.3 Sign-in

- Methods: **phone + SMS code** (main), **Google**, **email + 6-digit code**. Apple sign-in exists but is off. Guest mode exists but is off. Email + password is off for learners. Staff sign in the same way as learners and their role decides what they can open; the website has no separate staff form, but the API still accepts email + password from staff (used in §10.5).
- The server decides which methods are on (`GET /api/v1/auth/methods`, driven by `AUTH_*` variables).
- Tokens: a 15-minute JWT access token and a 30-day refresh token (both HS256 with `JWT_SECRET`, marked by a `typ` claim of `access` or `refresh`). The API accepts only access tokens as `Bearer`; `/auth/refresh` accepts only refresh tokens. Tokens issued before the `typ` claim are classified by their `role` claim (only access tokens had one). The app keeps tokens in the secure store; the website keeps them in `localStorage`.
- **Sessions:** every registered sign-in starts a session, a row in `refresh_tokens` whose `token` column holds a random session id (not the token itself). Both tokens carry it as the `sid` claim. `/auth/refresh` works only while that session is active, and each refresh extends it by 30 days (one conditional SQL update, so a logout at the same moment is never undone). Logout revokes the session. A password change revokes all of the user's other sessions; a password reset and an admin deactivating a user revoke all of them. A daily job (03:30) deletes long-expired rows. Refresh tokens from before sessions existed (no `sid`) start a session on their first refresh, unless the user's tokens were revoked after the token was issued: every "revoke all" also writes a marker row (already revoked, `token` starting with `all:`) that such tokens are checked against. The fallback can be removed 30 days after the deploy, when the last of those tokens has expired. Guest tokens use `guest_sessions` instead.
- **Store-review account:** emails listed in `AUTH_REVIEW_EMAILS` may sign in with email + password even though learner password login is off. The app reveals that form after 7 taps on the logo on the sign-in screen. This exists for Google/Apple reviewers (see [§14](#14-known-issues-risks-and-open-decisions)).

### 3.4 Paid access offline: the lease

- When a learner is premium, the app asks `POST /api/v1/license/lease` for a **lease**: a compact JWS signed with **Ed25519** by the server's licence signing key (key id `k1` in production).
- The app verifies the lease with the public key built into it (`EXPO_PUBLIC_LICENSE_PUBLIC_KEYS`) and also fetches `GET /api/v1/license/public-keys`.
- A lease lasts up to 14 days (60 for lifetime packages) and never beyond the subscription end; the app renews it when online. If the lease is missing, expired, for another device or fails to verify, the app falls back to the free tier.
- Device limit: default 2 devices per premium user; the least recently seen device is revoked.
- **The production licence key must never be lost or regenerated.** Installed apps only trust the public keys they know. To rotate, add the old public key to `LICENSE_PREVIOUS_PUBLIC_KEYS` and ship an app that knows the new key first.

### 3.5 Sync

The app records practice answers, finished mock tests, reading progress, flags and bookmarks in a local **outbox**, then calls `POST /api/v1/sync/push` (batches of 200) and `GET /api/v1/sync/pull`. Events are idempotent by client event id; last write wins; mock tests are re-graded on the server.

### 3.6 Payments

- **Online (ArifPay):** `POST /api/v1/billing/payments` returns a hosted checkout URL; the app/website opens it; success is confirmed only by asking ArifPay's status API (the webhook just triggers a re-check). A scheduler re-checks pending payments. Off at the time of writing: `ARIFPAY_API_KEY` is not set.
- **Direct transfer:** the learner pays one of our receiving accounts (Telebirr or bank), then submits the receipt details. **Veritas** checks amount, receiver, date and duplicates. The amount must be **at least** the price the learner owes (after a sale or referral discount): more is accepted and the amount received is what revenue and commissions count; less is refused, and the learner can ask for a manual check. Anything uncertain lands in Backoffice → Billing → Payments for an admin to approve or reject. Receipts usually mask the receiving number (`2519****1234`), which proves little more than the last 4 digits, so a masked match is approved automatically only if the receiver **name** on the receipt also matches the account holder name of that receiving account; otherwise it goes to review. Set each receiving account's holder name exactly as it appears on Telebirr and bank receipts. Small spelling differences (Estifanos/Estiphanos) are accepted. Details that cannot be right (a CBE number under Telebirr, an FT number without the 8 account digits) are refused in the form. A learner whose receipt is refused can press **Ask us to check**, which sends the payment to the same review list with their message.
- A successful payment creates an **entitlement** (premium until a date, or lifetime). Premium-only API calls return 403 `SUBSCRIPTION_REQUIRED` or `FREE_USAGE_EXCEEDED`.
- A channel is offered only if both its environment switch (`BILLING_ONLINE_ENABLED`, `BILLING_MANUAL_ENABLED`) and its database setting (Backoffice → Billing → Payment methods) are on.
- **Referral codes** (since V13): approved partners (instructors, schools, influencers, anyone) share a code or a link `zeydrive.com/r/CODE`. The learner gets the partner's discount on their **first** paid purchase (rounded down to whole birr, never stacked with a sale); the partner earns a commission % of what we received. Partners apply on the website page `/partner` or an admin adds them; nothing works until an admin approves. Rules and endpoints: `CONTRACT.md` §8.1. Commissions are paid by hand (§19.21).
- **Refunds** (since V13): send the money back by hand, then record it on the payment (§19.22). That marks it refunded, takes back only the access it paid for and cancels an owed commission. Code: `module/referral` (backend), `components/billing/referral-code.tsx`, `app/[locale]/partner`, `app/[locale]/r/[code]` (website), `components/paywall/ReferralField.tsx` (app, from 1.0.2).

### 3.7 Mock tests

Mock tests draw questions with a weighted random algorithm defined in `CONTRACT.md` §5. It is implemented twice and must stay identical: `zey-drive-mobile/src/offline/mockDraw.ts` and the backend `MockDrawService` (a parity test exists). Exam rules are set per licence category in Backoffice → Mock tests (`mock_test_configs`: number of questions, minutes, pass mark, and topic weights = questions per topic out of the total). Migration V14 set balanced weights for every category that had none; without weights a test follows the size of the bank, which is almost half vehicle technology. The "All" category draws from the whole bank, vehicle-specific topics included. 50 questions and 60 minutes are confirmed by the owner; the pass mark (seeded as 37) still has to be confirmed and can be changed there at any time.

---

## 4. Environments, URLs and outside services

### 4.1 Environments

| Environment | What | Where |
|---|---|---|
| Production | backend, website, database, Caddy | one VPS, user `ubuntu`, stack in `/opt/zeydrive/app/deploy` |
| Local development | backend on port 8085, PostgreSQL on 5433, Metro on 8090, website on 3000 | a developer PC (the original was Windows 11 with Git Bash) |

There is **no staging environment**. CI (`.github/workflows/ci.yml`, GitHub Actions) runs on every push to `main` and every pull request: backend tests, website type check + lint + build, app type check + tests, and the content validator. It only checks. Deploying is a separate, hand-started workflow (`.github/workflows/deploy.yml`, §10.2). Note that every EAS build profile of the app, including `development`, points at the **production** API.

### 4.2 Public addresses

| Address | Serves |
|---|---|
| `https://www.zeydrive.com` | website and backoffice (`/am/...`, `/en/...`; backoffice at `/en/backoffice`) |
| `https://zeydrive.com` | permanent redirect to www |
| `https://api.zeydrive.com` | backend API (`/api/v1/...`) and media (`/media/...`) |
| Play Store | package `com.zeydrive.app` (internal testing at the time of writing) |

`/swagger-ui*`, `/api-docs*` and `/actuator*` are blocked from outside by Caddy (they return 404). Check health from inside the server (see [§10](#10-production-server-and-deployment)).

### 4.3 Outside services

| Service | Used for | Configured in |
|---|---|---|
| VPS provider | the production server (2 vCPU / 4 GB, Ubuntu, Docker) | SSH key `~/.ssh/zeydrive-vps` on the owner's PC; host in `deploy/scripts/push-to-server.sh` |
| Domain registrar + **Cloudflare DNS** | `zeydrive.com`; A records for `@`, `www`, `api` point at the VPS, **proxy off** | Cloudflare dashboard |
| **Cloudflare R2** | private bucket `zeydrive` for off-server database backups (rclone). R2 media storage is supported but not used. | `/opt/zeydrive/rclone.conf` on the server |
| Let's Encrypt | HTTPS certificates, automatic through Caddy | `ACME_EMAIL` in `deploy/.env` |
| **ZeptoMail** (Zoho) | transactional email: login codes, password reset, support replies | `ZEPTOMAIL_*` in `deploy/backend.env` |
| **SMS Ethiopia** | SMS login codes (needs an approved sender ID; numbers as `2519…`/`2517…`) | `SMS_PROVIDER`, `SMS_ETHIOPIA_*`. AfroMessage is an alternative adapter. |
| **Veritas** (veritas.et) | checks transfer receipts (Telebirr, CBE, CBE Birr, M-Pesa, Dashen, Abyssinia) | `BILLING_VERIFIER=VERITAS`, `VERITAS_*`. verify.et is an alternative. |
| **ArifPay** | online checkout | `ARIFPAY_*` (**not set**; `ARIFPAY_SANDBOX` defaults to true) |
| Chapa | old adapter, inactive | `CHAPA_*` |
| **Google Cloud** (OAuth) | Google sign-in: one Web client id shared by backend, website and app, plus Android clients for the upload and Play signing keys | `GOOGLE_CLIENT_ID` (backend, website), `EXPO_PUBLIC_GOOGLE_*` (app, `eas.json`) |
| **Google Play Console** | app listing, internal testing track | service-account key for `eas submit` (kept outside git) |
| **Expo EAS** | cloud builds and store submission; project slug `zey-drive`, owner `zekariasn` | `eas.json`, EAS environment variables |
| **Sentry** | crash reports from the app; org `habesha-drive`, project `zeydrive-mobile` | DSN in `eas.json`; `SENTRY_AUTH_TOKEN` as an EAS secret |
| Apple | not live: Apple sign-in off, no App Store app yet; `eas.json` still has old IDs | — |
| GitHub | source code | repo `zekariass/ethio-drive` |

---

## 5. Local development setup

### 5.1 Tools

- **Java 21** (Temurin or Oracle JDK). Maven comes with the wrapper (`./mvnw`).
- **Node.js 22** (the website Docker image uses Node 22) and npm.
- **PostgreSQL 17** binaries (for the local database cluster).
- **Android SDK** with `adb`, an Android phone or emulator, and an Expo account with access to the EAS project.
- **Python 3** with Pillow (content tools and screenshot scripts). On Windows use `python -X utf8`.
- Git Bash on Windows (most commands in the docs are bash).

### 5.2 Database

The original setup is a project-local PostgreSQL cluster in `.devdb/` on **port 5433**, database `zeydrive_dev`, role `zeydrive`. It is not a Windows service: start it with `.devdb/start.bat` (stop with `stop.bat`) after every reboot. The scripts call `C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe`.

On a new machine you can instead run the dev container in `zey-drive-be/docker-compose.yml` (PostGIS 17, host port 5440) or any PostgreSQL 17, then point `DB_URL` at it. Flyway creates the schema on first start.

### 5.3 Backend

```bash
cd zey-drive-be
cp .env.example .env          # fill in DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET (>= 32 chars) at least
# Every secret variable must exist in .env, even if empty: there are no secret defaults.
# Useful local values: SMS_PROVIDER=dummy (codes go to the log), STORAGE_PROVIDER=local,
# SMS_EXPOSE_OTP_IN_DEV=true, APP_RATELIMIT_APIREQUESTSPERMINUTE=1000
./mvnw spring-boot:run        # or: ./mvnw -o package -DskipTests && java -jar target/theorytest-0.0.1-SNAPSHOT.jar
```

- `.env` is loaded automatically (spring-dotenv). It is git-ignored.
- Without `LICENSE_SIGNING_PRIVATE_KEY`, a development licence key is generated into `zey-drive-be/.dev-license-key` (git-ignored). Its public key is in `_handoff/dev-license-public-key.txt`.
- A fresh database has two **seeded admins**: `admin@zeydrive.com` (migration V2, well-known default password) and the account named in `OWNER_ADMIN_EMAIL` (V16, no password: Google or email code; read only when V16 first runs). The default password is fine locally; it was changed in production. On a new live server deactivate that account (`deploy/README.md` §4). Locally, `AUTH_EMAIL_ENABLED=true` shows the website's password form for it.
- Swagger UI locally: `http://localhost:8085/swagger-ui.html`.
- Tests: `./mvnw test` (on Windows with a space in the JDK path: `JAVA_HOME="/c/Program Files/Java/jdk-21" ./mvnw -q -o test`). About 315 tests at the time of writing. If a `-q` run fails to compile, run again without `-q`. The full-context test only runs when `DB_URL` is set.

### 5.4 Loading content locally

From `zey-drive-be`, after packaging the jar:

```bash
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import --server.port=0 \
     --content.import.path=../zey-drive-content --content.import.dry-run=true   # expect "DRY RUN OK"
java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import --server.port=0 \
     --content.import.path=../zey-drive-content
```

Then sign in to the backoffice as an admin and publish a release (Content → Releases), or `POST /api/v1/admin/content/releases`. A full import takes a while; later imports of a few changed files are quick.

### 5.5 Website

```bash
cd zey-drive-fe
cp .env.local.example .env.local    # NEXT_PUBLIC_API_BASE_URL=http://localhost:8085, optional NEXT_PUBLIC_GOOGLE_CLIENT_ID
npm install
npm run dev                         # http://localhost:3000/am
npx tsc --noEmit                    # type check
npm run lint                        # eslint
```

### 5.6 Mobile app

```bash
cd zey-drive-mobile
npm install                         # .npmrc sets legacy-peer-deps=true: keep it
cp .env.example .env                # EXPO_PUBLIC_API_BASE_URL etc. (see §8)
```

The app uses native modules, so it needs a **development client** build (not Expo Go):

- Build one with `eas build --profile development --platform android`, or locally with `npx expo run:android` (this generates the git-ignored `android/` folder through prebuild).
- Start Metro: `EXPO_PUBLIC_APP_ENV=development CI=1 npx expo start --dev-client --port 8090 --clear`. Port 8090 was chosen because 8081/8082 were taken on the original PC.
- Phone over USB or wireless adb: `adb reverse tcp:8090 tcp:8090` (and `tcp:8085` if the app should reach a local backend at `http://localhost:8085`), then open the dev client and enter `http://localhost:8090`. The current dev client's link scheme is `exp+zey-drive://` (older notes say `exp+ethio-drive://`, which only matches an old build).
- Metro's file watcher sometimes misses changes on Windows: restart Metro with `--clear` after syncing a content pack.
- Unit tests: `npm test` (Jest, about 84 tests).

### 5.7 Content tools

From `zey-drive-content`: `node tools/validate-questions.js` (fast rule check, no database), `node tools/option-length-report.js`, `python tools/question-coverage.py`, `python tools/figures.py`, `python tools/optimize-media.py`. See [§9](#9-learning-content-zey-drive-content).

---

## 6. Backend (`zey-drive-be`)

### 6.1 Stack

Spring Boot 3.4.5, Java 21, Spring Security with a custom JWT filter (jjwt 0.12), Spring Data JPA (Hibernate `ddl-auto: validate`), Flyway, PostgreSQL 17, Caffeine, bucket4j rate limiting, MapStruct, Lombok, springdoc-openapi, Thymeleaf email templates, AWS SDK v2 S3 (for R2), spring-dotenv. Main class: `com.habeshadrive.theorytest.TheoryTestApplication`.

### 6.2 Code layout (`src/main/java/com/habeshadrive/theorytest/`)

| Package | Purpose |
|---|---|
| `common/config` | Security (URL rules), CORS, async, OpenAPI |
| `common/dto` | `ApiResponse` envelope `{success, data, message, error}`, page types |
| `common/exception` | `GlobalExceptionHandler` and typed exceptions (e.g. `ForbiddenException` returns its own message) |
| `common/i18n` | translation framework and content-language resolution (falls back to Amharic) |
| `common/storage` | `StorageService` (local disk or R2); `StorageWebConfig` serves `/media/**` with a strict Content-Security-Policy |
| `common/util` | `CurrentUser` (`isAdmin()`, role helpers) |
| `security` | `JwtAuthenticationFilter`, `JwtTokenProvider`, `RateLimitFilter` |
| `module/admin` | every `/api/v1/admin/*` controller and service, including content editing and the review queue (`ContentReviewService`) |
| `module/assessment` | online mock tests, `MockDrawService`, grading |
| `module/auth` | register/login, phone and email codes, Google/Apple, guest, SMS providers |
| `module/compliance` | countries, jurisdictions (Ethiopia = 1), languages |
| `module/content` | books, sections, topics, questions, options, signs, licence categories, media, access rules (`ContentAccess`) |
| `module/contentpack` | CLI importer, pack builder, releases, manifest and pack download API |
| `module/device` | device limits, revoke/restore |
| `module/learning` | practice answers, progress, flags, bookmarks, reading progress |
| `module/license` | Ed25519 lease signing |
| `module/payment` | billing, ArifPay / Veritas / verify.et / Chapa adapters, finalisation, reconciliation schedulers, revenue reports |
| `module/subscription` | entitlements, free usage |
| `module/support` | support tickets (users and guests), the issue list (§6.4) |
| `module/sync` | push/pull, gzip request filter |
| `module/system` | `system_config` key-value settings |
| `module/user` | profile, settings, languages |

### 6.3 API

Everything is under `/api/v1`. Responses are wrapped as `{success, data, message, error}`. The live OpenAPI document is the most precise reference (Swagger UI locally; blocked in production). Main groups:

- **Public:** `/auth/*`, `/content/*` (topics, books, sections, signs, licence categories, settings, `manifest`, `packs/{lang}/{version}`), `/license/public-keys`, `/jurisdictions/**`, `/countries/**`, `/subscription-packages/**`, `/media/**`, `/guest/contact/**`, `POST /issues` (report a problem; 30 per hour per address), payment webhooks `/webhooks/billing/*`.
- **Signed-in learner:** `/users/me`, `/practice/*`, `/flags/*`, `/mock-tests/*`, `/leaderboard`, `/billing/*`, `/license/lease`, `/sync/push|pull`, `/contact`.
- **Staff:** `/admin/*` (see roles below).

### 6.4 Roles

Database roles: `student`, `data_entry`, `co_owner`, `admin` (authorities `ROLE_STUDENT`, `ROLE_DATA_ENTRY`, `ROLE_ADMIN`; a co-owner carries `ROLE_CO_OWNER` and `ROLE_DATA_ENTRY`). **Co-owner** = everything in the Data entry column, plus what the co-owner table below lists. Enforced three ways: URL rules in `SecurityConfig`, `@PreAuthorize` on every admin controller (checked by `AdminRoleRulesTest`), and guards inside the content services (checked by `ContentStaffRulesTest`).

| | Admin | Data entry (content staff) |
|---|---|---|
| Questions | everything, including publish | create (starts as draft), edit, submit for review. Cannot publish, delete or switch any question on or off. Editing a published question sends it back to review. |
| Book sections, signs | everything | edit text, pictures, order. Cannot change free access, active, numbering, section or licence categories. Edits go live but are flagged for an admin to check. |
| Media | everything | upload new png/jpg/webp/gif. Cannot replace existing files or upload SVG. |
| Topics, books, sign categories | everything | read only |
| Releases, import, translations, settings, review queue | yes | no |
| Billing, packages, payment methods, users, entitlements, system config | yes | no |
| Issues (Tracking → Issues) | log, read, note, edit any, assign, change any status | log, read all, note; edit what they logged while it is open; change the status of issues assigned to them. Cannot assign. Do not see learners' names, phones or emails. |

| Co-owner also gets | Limits |
|---|---|
| New signs | hidden from learners until an admin approves them (Content → Review). An admin can send one back with a note; saving it sends it in again. The book section can be changed until the sign is live. |
| Revenue totals (Revenue page) | read only, no CSV of payments |
| Payments: list, approve, reject | only waiting ones. Cannot change the amount; cannot approve a payment that shows less than the price, another receiver's account, the wrong currency or an unfinished transfer; cannot approve or reject their own payment. No refunds. |
| Payment methods and receiving accounts | read only |
| Support messages | read, reply, change status |
| Issues | log, read, note, edit any, see learners' details. Cannot assign; change the status of issues assigned to them only |
| Referrals | everything, including rates (discount up to 90 %) and marking commissions paid |

A co-owner has no access to users, entitlements (free access), packages and prices, mock tests, system settings or releases.

Every content write is recorded in the `content_changes` table. Admins see a **Review** page with a count badge (questions and new signs waiting for approval plus staff edits to check).

### 6.5 Database and migrations

Flyway migrations in `src/main/resources/db/migration`:

| Version | Content |
|---|---|
| V1 | clean Ethiopian baseline (about 66 tables); the old UK migrations are kept in `docs/legacy-migrations/` for reference only |
| V2 | seed: Ethiopia, languages, licence categories, `system_config`, packages with placeholder prices, payment methods, mock configs, bootstrap admin |
| V3 | content v2: coverage, release media manifest and min app version, topic-based licence scope, `media_assets`, `mock_test_configs` |
| V4 | billing and offline columns, sync tombstones |
| V5 | payment channel settings and receiving accounts (Veritas) |
| V6 | `data_entry` role, account deactivation |
| V7 | received amount on payments |
| V8 | `email_otps` |
| V9 | `content_changes` (audit log and review queue) |
| V10 | `device_reclaims` and `system_config` `device.reclaims_per_30_days` = 3 |
| V11 | day packages: `subscription_packages.duration_days`, `payments.duration_days_snapshot` |
| V12 | `system_config` `payment.max_transfer_age_hours` = 48 |
| V13 | referrals: `referral_partners`, `referral_commissions`, referral columns on `payments`; refund columns on `payments` (`refunded_by`, `refund_reason`, `refund_reference`) |
| V14 | mock-test rules for "All" and topic weights for every licence category |
| V15 | `payments.review_requested_at`, `payments.review_request_note`; new labels and a longer reference field for CBE transfers |
| V16 | the account in `OWNER_ADMIN_EMAIL` as an admin on a new database (no password; skipped when unset or it exists) |
| V17 | role `co_owner` |
| V18 | `system_config` `payment.help_video_url` = empty (no video) |
| V19 | simpler CBE receipt labels, current Telebirr example number |
| V20 | issue list: more columns on `report_issues`, `issue_notes` |
| V21 | pictures on issues: `issue_images` |
| V22 | `users.erased_at`: when a deleted account's data was erased |
| V23 | `traffic_signs.approval`: a co-owner's new sign, `waiting` or `returned` (hidden from learners) |

Rules: **never edit an applied migration** (production has run them all); add a new `V20__...sql`. Back up the database before deploying a new migration (§19.1). Prices are stored in santim (`amount_minor`, 100 santim = 1 birr). Text lives in `<entity>_translations` tables keyed by `(entity_id, language_id)` with a status and a source hash.

### 6.6 Configuration

All configuration is in `src/main/resources/application.yml`, read from environment variables. Profiles: `prod` (requires the licence signing key) and `import` (no web server; content CLI). Important variables, grouped (full list with comments in `zey-drive-be/.env.example` and `deploy/backend.env.example`):

- Database: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
- Tokens and URLs: `JWT_SECRET`, `BACKEND_BASE_URL`, `FRONTEND_BASE_URL`, `PUBLIC_WEB_URL`, `CORS_ALLOWED_ORIGINS`, `PAYMENT_ALLOWED_REDIRECT_HOSTS`
- Sign-in: `AUTH_PHONE_ENABLED`, `AUTH_GOOGLE_ENABLED`, `AUTH_APPLE_ENABLED`, `AUTH_EMAIL_ENABLED`, `AUTH_EMAIL_CODE_ENABLED`, `AUTH_GUEST_ENABLED`, `AUTH_REVIEW_EMAILS`, `OWNER_ADMIN_EMAIL`, `GOOGLE_CLIENT_ID`, `APPLE_CLIENT_ID`
- SMS: `SMS_PROVIDER` (`SMS_ETHIOPIA` | `AFROMESSAGE` | `dummy`), `SMS_ETHIOPIA_*`, `AFROMESSAGE_*`, `SMS_OTP_*` limits
- Email: `ZEPTOMAIL_*`
- Storage and content: `STORAGE_PROVIDER` (`local` | `r2`), `STORAGE_LOCAL_DIR`, `STORAGE_PUBLIC_BASE_URL`, `R2_*`, `CONTENT_MIN_APP_VERSION`
- Billing: `BILLING_ONLINE_ENABLED`, `BILLING_MANUAL_ENABLED`, `BILLING_VERIFIER`, `BILLING_MAX_TRANSFER_AGE_HOURS` (fallback only: Back office → Settings → Payments wins), `ARIFPAY_*`, `VERITAS_*`, `VERIFY_ET_*`, `CHAPA_*`
- Licence: `LICENSE_SIGNING_KEY_ID`, `LICENSE_SIGNING_PRIVATE_KEY`, `LICENSE_PREVIOUS_PUBLIC_KEYS`
- Rate limits: `APP_RATELIMIT_AUTHREQUESTSPERMINUTE` (default 20), `APP_RATELIMIT_APIREQUESTSPERMINUTE` (default 100). Counted per client IP. The filter trusts `X-Forwarded-For` only when the request comes from a private address (Caddy on the Docker network) and then uses the last entry, which Caddy sets; buckets expire after 10 minutes idle.

### 6.7 Background jobs

ArifPay and verify.et reconciliation schedulers (every 2 minutes for pending payments), the daily 03:30 purge of expired sign-in sessions, and the daily 03:45 erasing of deleted accounts (`account.erasure-cron`, §6.9). The nightly backup is a server cron job, not part of the backend.

### 6.8 Operational endpoints

`/actuator/health` is public (used by Docker's health check). Every other actuator endpoint needs an admin token; Prometheus is not exposed. Swagger UI is turned off in production by `deploy/docker-compose.yml`. Error responses carry a message but never a stack trace.

### 6.9 Deleting an account

A learner deletes the account in the app (Profile → Delete Account), which calls `DELETE /users/me`. Website-only users ask by email; the website has no delete button.

1. The account is closed at once (`users.deleted_at`): sign-in and refresh stop working and the phone number or email can sign up again as a new, free account.
2. `AccountErasureService` then erases the data. If that fails, the account stays closed and the 03:45 job tries again every night until `users.erased_at` is set.

| Erased | Kept |
|---|---|
| name, email, phone number, password and provider id; practice, mock tests, flags, bookmarks, reading progress, leaderboard; devices, leases and sessions; settings; messages to support; payment and account reports; the person's pictures; sign-in codes | payments, entitlements (set to `canceled`) and referral commissions, tied to a `users` row without personal details; reports about the content, without the person |

Erasing cannot be undone. Backups made before it still hold the data until they expire (14 days on the server, 30 days off the server). A new table with learner data needs a line in `PERSONAL_TABLES`.

---

## 7. Website and backoffice (`zey-drive-fe`)

### 7.1 Stack

Next.js 16.1 (App Router, `output: 'standalone'`), React 19, next-intl 4, Tailwind CSS 4, shadcn-style Radix components, zustand, axios, `@react-oauth/google`, recharts (revenue chart). No automated tests; CI runs the type check, lint and build.

### 7.2 Layout

- `app/[locale]/...`: every page sits under a locale (`/am`, `/om`, `/ti`, `/en`; default `am`). Use the locale-aware `Link`/`useRouter` from `i18n/routing.ts`, not `next/link`.
- Learner pages: landing, `login`, `register`, `practice` (home), practice topics and runner, `practice/book/...` (reader), `practice/traffic-signs`, `practice/mock-test/...`, `practice/flags`, `leaderboard`, `pricing`, `payment/return`, `profile`, `contact`, legal pages.
- `app/[locale]/backoffice/...` (English only): dashboard, issues, content (review, topics, book, questions, signs, media, coverage, import, releases, translations), mock tests, billing (packages, payments, payment methods, referrals, revenue), users, support, settings. What each page does: [ADMIN_MANUAL.md](ADMIN_MANUAL.md).
- `messages/{am,om,ti,en}.json`: interface text. Amharic is the source; missing keys in other languages silently fall back to Amharic.
- `lib/api/client.ts`: axios client (token refresh, `Accept-Language`, retry of GET on 429, paywall redirect). `lib/admin/api.ts` + `lib/admin/types.ts`: backoffice API. `lib/admin/staff.ts`: role helpers and the review-count badge.
- `middleware.ts`: next-intl routing plus a fix for redirect headers behind a proxy.

### 7.3 Configuration

Only public build-time variables (no server secrets): `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_FILES_BASE_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_DEFAULT_JURISDICTION_ID`, `NEXT_PUBLIC_ANDROID_APP_URL`, `NEXT_PUBLIC_IOS_APP_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL`. **They are baked in at build time**: changing one in production means rebuilding the `web` image. In production they are passed as build arguments by `deploy/docker-compose.yml`.

### 7.4 Things to know

- Sign-in state lives only in the browser (`localStorage`); the backoffice gate is client-side, and the backend enforces the real rules (403).
- `images.remotePatterns` allows any https host.
- Some fallbacks still point at an old public R2 bucket URL and `localhost:8085`; production overrides them through build arguments.
- The service worker is the hand-written `public/sw.js` (no PWA plugin).
- Old rich text in the database is Quill HTML; the `.quill-content` styles in `app/globals.css` display it, so keep them.

---

## 8. Mobile app (`zey-drive-mobile`)

### 8.1 Stack

Expo SDK 54, React Native 0.81.5 (New Architecture on), React 19.1, TypeScript, React Navigation 7, NativeWind 4 (Tailwind 3), expo-sqlite, zustand, TanStack Query, axios, i18next, Sentry, Google Sign-In, `@noble/ed25519` (lease check), fflate (gunzip).

### 8.2 Identity and versions

- Name **Zey Drive**, slug `zey-drive`, Android package and iOS bundle id `com.zeydrive.app`, link schemes `zeydrive://` and `ethiodrive://` (kept for old builds).
- `app.json` `version` is the user-visible version (**1.0.7** at the time of writing). The rule agreed with the owner: raise it by 0.01 for each new store build (1.0.1 → 1.0.2 …).
- `versionCode` / `buildNumber` are **not** in `app.json`: `eas.json` uses `appVersionSource: remote` and `autoIncrement`, so EAS assigns them (versionCode 3 was the first successful build).

### 8.3 Code layout (`src/`)

- `navigation/`: five tabs (Home, Learn, Practice, Mock, Profile) plus pushed screens (book reader, search, signs, practice session, mock test and review, paywall, settings, sign-in screens). Practice, Mock and Profile need sign-in.
- `offline/`: the core.
  - `db/`: three SQLite databases: `content.db` (the content pack, full-text search), `content-staging.db` (for atomic swaps) and `user.db` (progress, outbox, lease).
  - `bootstrap.ts`: first launch imports the bundled pack; later launches swap in a newer bundled pack, load the lease, start sync and check for updates.
  - `contentUpdater.ts`: manifest check, resumable download, sha256 check, media download, swap. Blocks updates if the pack needs a newer app (`minAppVersion`).
  - `sync.ts`, `outbox.ts`: push/pull with back-off.
  - `lease.ts`, `jws.ts`: lease fetch and Ed25519 verification.
  - `entitlement.ts`: `useEntitlement()` decides free vs premium.
  - `mockDraw.ts`: mock-test draw (must match the backend).
- `api/`, `services/auth/`, `store/`: network calls, sign-in, zustand stores.
- `i18n/locales/{am,om,ti,en}.json`: interface text. `config/theme.ts`: colours (primary `#047857`, accent `#F59E0B`) and fonts (Noto Sans Ethiopic). Tablets get 1.3× text from 768 dp.
- `plugins/withAndroidReleaseOptimizations.js`: Android release settings. Because `android/` is regenerated on every build, **native changes must go into config plugins**, never into `android/`. Do not turn on R8 full optimisation (it breaks expo-sqlite).

### 8.4 Configuration

Variables read by the app (`src/config/env.ts`, `src/config/license.ts`): `EXPO_PUBLIC_API_BASE_URL` (production: `https://api.zeydrive.com/api`), `EXPO_PUBLIC_ASSETS_BASE_URL`, `EXPO_PUBLIC_APP_ENV`, `EXPO_PUBLIC_DEFAULT_JURISDICTION_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_APPLE_SERVICE_ID`, `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_LICENSE_PUBLIC_KEYS`.

- For EAS builds they are set per profile in `eas.json` (they are public values). `SENTRY_AUTH_TOKEN` is a secret EAS environment variable.
- Locally they come from `zey-drive-mobile/.env` (git-ignored; `.env.example` is the template).
- If `EXPO_PUBLIC_LICENSE_PUBLIC_KEYS` is missing from a build, every user is treated as free.

### 8.5 Bundled content

`assets/content/pack-am.zdpack` (about 4.5 MB of JSON) plus `assets/content/media/` (sign and figure images), and the generated `src/offline/pack/bundledMedia.generated.ts` (holds `BUNDLED_PACK_VERSION`). Refresh them with `scripts/sync-content-pack.js` (see [§11](#11-releasing-the-mobile-app)). Do not edit the generated file by hand.

---

## 9. Learning content (`zey-drive-content`)

This folder is the source of truth for what learners read and practise. The binding format is `CONTRACT.md` §2 and §2.1; the authoring guide is `zey-drive-content/README.md`.

### 9.1 Layout

| Path | Content |
|---|---|
| `settings.yaml` | max answer options (4, cap 5), free mock tests (1), lease days (14 / 60 lifetime), devices (2) |
| `licence-categories.yaml` | 11 codes, 7 shown: `ALL` (default), MOTO, AUTO, TAXI1, PUBLIC2 (ህዝብ 1–2), DRY2 (ደረቅ 1–3), LIQUID2 (ፈሳሽ 1–2); TAXI2, PUBLIC1, DRY1 and LIQUID1 are merged into them and switched off |
| `topics.yaml` | the practice topic tree (52 codes): free flag, icon, licence categories, linked sections |
| `traffic-signs.yaml` | 6 categories, 165 signs |
| `book/ch01..ch10/` | `_chapter.yaml` plus one Markdown file per section (`1.1.2.md` …) with YAML front matter (`number`, `title`, `sort`, `isFree`/`inheritFree`, `licenceCategories`, `targetQuestions`) |
| `questions/<section>.yaml` | questions per section |
| `facts/<section>.md` | checklist of testable facts per section (questions cite them in `sourceRef`; `[CONFIRM]` = needs the owner's confirmation). Not imported. |
| `media/signs/`, `media/figures/` | images, referenced as `media:<key>` |
| `GLOSSARY.md`, `FIGURES.md` | agreed terms; figure list |
| `dist/` | generated export (git-ignored) |
| `tools/` | `validate-questions.js`, `option-length-report.js`, `question-coverage.py`, `figures.py`, `optimize-media.py` |

### 9.2 Rules that the importer enforces

- Text fields are language maps (`{am, om, ti, en}`); `am` is required.
- Markdown dialect: `##`–`####` headings (no `#`), paragraphs, bold/italic, lists, GFM tables, `> **ማስታወሻ:**` notes, `---`, images `![caption](media:key)`. **No** raw HTML, links, code blocks or footnotes. The first paragraph of a section is the free teaser and must stand alone.
- Questions: exactly one correct option; 2 to max options; true/false uses exactly እውነት/ሀሰት; unique option texts; published questions need an explanation; every media key must exist; set `shuffleOptions: false` when an option refers to other options.
- The import is all-or-nothing and upserts by `code` (sections by `number`). It never deletes: set `active: false` instead.
- Do not write section or table numbers in handbook texts. Learners see "Chapter 1 · Lesson 5", counted automatically (CONTRACT §3.3); the file number (`1.1.2`) is an internal key. The `(📖 1.1.1)` note at the end of explanations is for editors and is hidden from learners.
- Voice: gender-neutral Amharic, our own wording, normalised spelling (no ሠ ሣ ሥ ጐ ዉ ፀ variants).

### 9.3 Two ways content changes

1. **Files + import** (bulk changes, new chapters): edit files, run `node tools/validate-questions.js`, import with a dry run, import, publish a release. Commit the files.
2. **Backoffice** (small fixes by staff): edit in the browser; content staff edits wait for admin review. Then an admin publishes a release. Backoffice edits are **not** written back to the files, so the files and the database can drift.

**Protection against overwriting backoffice edits.** Every backoffice content write is in the change log (`content_changes`). The importer lists every item in the folder whose newest change is a backoffice write (questions, sections, topics, books, signs, sign categories, pictures; by code, section number or media key) under `backofficeEdits`. A dry run just shows them. A real import with such items writes nothing until the admin chooses:
- **keep**: those items are skipped, the rest is imported. They stay listed on later imports until the files catch up and an import replaces them, so copy the backoffice fix into the files soon.
- **replace**: the file version overwrites them; the log gets an `import-replace` row per item, so they stop being listed.

The backoffice import page shows the list and the two choices after the dry run. On the command line add `--content.import.backoffice-edits=keep` or `=replace`. Every import is logged as an `import` row (web and command line).

Rule of thumb: while only the owner edits content, the files are the master (fix the files and import; copy any backoffice fix into the files). Once content staff work in the backoffice, the backoffice is the master and only new material is imported.

---

## 10. Production server and deployment

### 10.1 Server layout

- Ubuntu with Docker and Docker Compose, 2 GB swap, ufw (22/80/443 open), fail2ban, unattended upgrades (set up by `deploy/scripts/server-setup.sh`).
- SSH: user `ubuntu`, key-only login. The original operator connects with `ssh -i ~/.ssh/zeydrive-vps -o IdentitiesOnly=yes ubuntu@<server>`. The host address is in `deploy/scripts/push-to-server.sh`.

| Path on the server | What |
|---|---|
| `/opt/zeydrive/app/` | a **plain copy** of `deploy/`, `zey-drive-be/` and `zey-drive-fe/` (**not** a git checkout) |
| `/opt/zeydrive/app/deploy/.env` | `DOMAIN`, `ACME_EMAIL`, `DB_PASSWORD`, website build values (mode 600); after a GitHub deploy also `BACKEND_IMAGE` / `WEB_IMAGE` (the running images). `.env.before-ci-deploy` is its copy from before the last GitHub deploy |
| `~ubuntu/.ssh/authorized_keys` | the operator's key, and the GitHub deploy key (`github-actions-deploy`), which may only run `deploy/scripts/ci-deploy.sh` (`restrict,command=…`) |
| `/opt/zeydrive/app/deploy/backend.env` | all backend secrets (mode 600) |
| `/opt/zeydrive/app/deploy/backups/` | nightly database dumps (must stay owned by `ubuntu`) |
| `/opt/zeydrive/content/` | copy of `zey-drive-content`, mounted read-only into the backend as `/content` |
| `/opt/zeydrive/backup.env`, `/opt/zeydrive/rclone.conf` | backup settings and the R2 credentials (mode 600) |
| `/opt/zeydrive/admin-password.txt` | the production admin login (keys `email`, `password`); never print it |
| `/opt/zeydrive/mobile-licence-public-key.txt` | the licence public key for app builds |
| `/opt/zeydrive/<name>-before.bak/` | backups of files replaced by earlier deploys |

Docker Compose project `zeydrive` (`/opt/zeydrive/app/deploy/docker-compose.yml`). Containers: `zeydrive-db-1` (Postgres 17, 1 GB, no published port), `zeydrive-backend-1` (1.2 GB, JVM heap 768 MB, `media` volume at `/app/storage`), `zeydrive-web-1` (600 MB), `zeydrive-caddy-1`. Logs rotate at 10 MB × 3.

### 10.2 How deploys are done

Step by step: deploy §19.1, roll back §19.2, without GitHub §19.3, server setup files §19.4. This section explains how it works.

**Normal way: the GitHub Deploy workflow** (`.github/workflows/deploy.yml`). Push to `main`, then GitHub → Actions → **Deploy** → Run workflow, choose `both`, `backend` or `web`, leave *version* empty.
1. It runs the CI checks on that commit; any failure stops it.
2. It builds the images on GitHub and pushes them to GitHub's container registry: `ghcr.io/<owner>/zeydrive-backend:<commit>` and `zeydrive-web:<commit>` (free; the server builds nothing, which matters on 4 GB). The images are **public**, like the repository: they contain only what is already in the public code (secrets come from `backend.env` when the container starts; the website's build values are public anyway). They can be made private under the owner's GitHub profile → Packages → package → Package settings; the deploy logs in with a token, but that setup has not been tried.
3. It connects to the server with the deploy key, which can only run `deploy/scripts/ci-deploy.sh`, and passes a short-lived read-only registry token on stdin (not stored).
4. `ci-deploy.sh`, per service, backend first: pulls the image, sets `BACKEND_IMAGE` / `WEB_IMAGE` in `deploy/.env`, restarts that service only, waits until it is healthy (backend) or answers (website). If not, it puts the previous image back and the run fails. If the backend fails, the website is not touched. It keeps the three newest images per service.
5. Afterwards: check the changed feature live and record the deploy in `WORKLOG.md`.

**Rollback:** run Deploy again with *version* = an earlier commit id that was deployed this way (its images are still in the registry). After a release with a database migration, an older backend may refuse to start; `ci-deploy.sh` then keeps the current one. Fix forward instead.

**Repository settings it needs** (Settings → Secrets and variables → Actions): secrets `DEPLOY_HOST`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`; variables `DOMAIN`, `GOOGLE_CLIENT_ID` (and, if ever used, `DEFAULT_JURISDICTION_ID`, `IOS_APP_URL`). The variables are the website's public build values and must match `deploy/.env`. To replace the key: make a new ed25519 key, put its public half into the server's `authorized_keys` with the same `restrict,command="/opt/zeydrive/app/deploy/scripts/ci-deploy.sh"` prefix, store the private half in `DEPLOY_SSH_KEY`, remove the old line.

**What it does not do:** changes to `deploy/` itself (compose file, Caddyfile, scripts) and content files still go to the server by file copy (below).

**Fallback: file copy and build on the server.** `deploy/README.md` describes a `git clone` / `git pull` flow. **In practice the server has no git checkout.** The first install used `deploy/scripts/push-to-server.sh` (tars `deploy`, `zey-drive-be`, `zey-drive-fe` without secrets and build output, copies and extracts them into `/opt/zeydrive/app`). Since then, a manual deploy copies only the changed files. **Since GitHub deploys exist, the source copy on the server can be older than what is running:** copy all changed source files first, and remove the `BACKEND_IMAGE=` / `WEB_IMAGE=` lines from `deploy/.env` so the build gets the local image name again; otherwise a server build would run older code.
1. **Commit first.** Deploy only what is committed, so the server always equals a known commit.
2. **Check the server matches the previous commit** for the files you will replace: compare `sha256sum` on the server with `git show <prev>:<path> | sha256sum` locally. If they differ, someone changed the server by hand: stop and find out why.
3. **Back up the files you will replace** on the server: `tar -cf /opt/zeydrive/<change>-before.bak/files.tar <paths>`.
4. **Back up the database** if the change has a migration: `bash /opt/zeydrive/app/deploy/scripts/backup.sh` (or wait for the nightly dump), then make sure it finished.
5. **Copy the changed files** (`scp` or `tar | ssh`), then verify their hashes on the server.
6. **Rebuild and restart** only the affected service, from `/opt/zeydrive/app/deploy`:
   ```bash
   docker compose build backend && docker compose up -d backend     # or: web
   ```
   Build one image at a time (the server has 4 GB). Expect 30–90 s of downtime for that service; the backend takes about a minute to start.
7. **Check:**
   ```bash
   docker compose ps
   docker compose logs --tail 100 backend                 # Flyway lines, "Started TheoryTestApplication"
   docker compose exec backend curl -s http://localhost:8085/actuator/health
   curl -s -o /dev/null -w '%{http_code}\n' https://www.zeydrive.com/en
   ```
   Then try the changed feature live.
8. **Record it** in `WORKLOG.md` (what, which commit, backups made, checks done).

**Rollback:** restore the files from the `*-before.bak` tar and rebuild. If the change included a migration, the old code may no longer match the new schema (Hibernate validates it at start-up). Prefer fixing forward with a new migration; restoring the database from a dump loses everything written since the dump.


### 10.3 Updating content in production

Step by step: §19.7–19.11 (backoffice fix, import page, server import, release).

1. Copy the changed content files to `/opt/zeydrive/content/` (keep the same folder structure; verify checksums afterwards).
2. Dry run, then import (from `/opt/zeydrive/app/deploy`):
   ```bash
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content --content.import.dry-run=true
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content
   ```
   A full import of everything took about an hour on this server; copying only changed files into a separate folder and importing that is much faster. If the dry run lists `EDITED` items (changed in the backoffice), add `--content.import.backoffice-edits=keep` or `=replace` to the import (§9.3).
3. Publish a release in the backoffice (Content → Releases). Phones pick it up within 12 hours on Wi-Fi.

### 10.4 Backups

Step by step: check and test §19.13, emergency restore §19.14.

- `deploy/scripts/backup.sh` runs from cron at 02:00 as `ubuntu`: `pg_dump` to `deploy/backups/zeydrive-YYYY-MM-DD.sql.gz` (kept 14 days), then rclone copies it to the R2 bucket `zeydrive` (kept 30 days). Log: `/var/log/zeydrive-backup.log`.
- `deploy/scripts/restore-test.sh` loads the newest dump into a throw-away database, prints row counts and drops it. Run it after any backup change and every few months.
- **Not in the dump:** `.env`, `backend.env` (keep copies in a password manager; the licence key in it must never be lost), and the `media` volume (uploaded images and published packs; re-importing content and publishing a release rebuilds them).

### 10.5 Everyday commands (in `/opt/zeydrive/app/deploy`)

| Task | Command |
|---|---|
| Status, memory | `docker compose ps`, `docker stats --no-stream`, `free -h` |
| Logs | `docker compose logs -f --tail 200 backend` |
| Restart a service | `docker compose restart backend` |
| Database shell | `docker compose exec db psql -U zeydrive zeydrive` |
| Disk | `df -h`, `docker system df`, `docker image prune -f` |
| Health | `docker compose exec backend curl -s http://localhost:8085/actuator/health` |
| Admin API token (never print the password) | read the email and password from `/opt/zeydrive/admin-password.txt` into shell variables, `POST /api/v1/auth/login`, use `data.accessToken` |

### 10.6 First-time setup of a new server

Follow `deploy/README.md` sections 0–5 (DNS, `server-setup.sh`, `.env` and `backend.env` from the examples, `docker compose up -d --build`, deactivate the default admin, import content, publish a release, set up backups). The server copy is pushed with `push-to-server.sh`, not cloned. **Do not** run `gen-license-key.sh` for an existing installation: reuse the existing production licence key from the password manager.

---

## 11. Releasing the mobile app

1. **Bundle the newest production content** (from `zey-drive-mobile`):
   ```bash
   node scripts/sync-content-pack.js --api https://api.zeydrive.com/api --lang am
   ```
   Check that `BUNDLED_PACK_VERSION` in `src/offline/pack/bundledMedia.generated.ts` equals the latest production release.
2. **Raise the version** in `app.json` by 0.01 (for example 1.0.1 → 1.0.2). EAS sets the versionCode.
3. Run `npm test` and `npx tsc --noEmit`.
4. **Build:** `eas build --platform android --profile production` (add `--clear-cache` after dependency changes). The build uses the `production` profile values in `eas.json`, including `EXPO_PUBLIC_LICENSE_PUBLIC_KEYS`, and uploads Sentry symbols (needs the `SENTRY_AUTH_TOKEN` EAS secret).
5. **Submit:** `eas submit --platform android --profile production --latest`. It goes to the Play **internal** track (`eas.json` → `submit.production.android.track`). Promote to closed/open testing or production in Play Console.
6. Install from the Play internal-testing link and check sign-in (phone, Google, email code), a practice session, a mock test, the paywall and an offline restart.
7. Commit the version bump and the bundled pack, and add a `WORKLOG.md` entry.

Store listing material: the description text in `store-assets/play/listing.md` (English and Amharic), screenshots in `store-assets/play/screenshots/` (see `store-assets/play/README.md`), current review notes in `zey-drive-mobile/review_information.md`.

**Google's rule for government information.** On 2026-12-25 Google Play rejected the app (*Misleading Claims, Missing Source Link for Government Information*) because the full description had no links to the sources. The description, the app (Profile → About, Acknowledgements, sign-in, chapter pages) and the website footer now say that Zey Drive is not a government app and link to the laws on `justice.gov.et`. Keep both, open the links before each submission, and never call our app, book or questions "official" in any language; `lawSources.test.ts` checks the texts and that the link lists match. `mot.gov.et` is the Ministry of Tourism, not transport.

If you change `CONTENT_MIN_APP_VERSION` on the backend, older apps stop receiving new content packs: only raise it when a pack truly needs a newer app.

---

## 12. Secrets and keys inventory

Values never go in git or in chat. Keep all of these in a password manager the owner controls.

| Secret | Lives in | Notes |
|---|---|---|
| Database password | `deploy/.env` (`DB_PASSWORD`) | |
| JWT signing secret | `deploy/backend.env` (`JWT_SECRET`) | changing it signs everyone out |
| **Licence signing private key** (Ed25519, kid `k1`) | `deploy/backend.env` (`LICENSE_SIGNING_*`) | **never lose or regenerate**; public half in `eas.json` and `/opt/zeydrive/mobile-licence-public-key.txt` |
| ZeptoMail API key | `deploy/backend.env` | |
| SMS Ethiopia API key | `deploy/backend.env` | |
| Veritas API key | `deploy/backend.env` | |
| ArifPay API key | `deploy/backend.env` | not set yet |
| Google OAuth client ids | `deploy/.env`, `deploy/backend.env`, `eas.json` | client ids are public; the Google Cloud project is the asset |
| R2 access key and secret | `/opt/zeydrive/rclone.conf` | backup bucket only |
| Production admin login | `/opt/zeydrive/admin-password.txt` | |
| Store-review account password | owner | remove or rotate after review (§14) |
| SSH key for the VPS | owner's PC `~/.ssh/zeydrive-vps` | add your own key; don't share keys |
| GitHub deploy key | GitHub secret `DEPLOY_SSH_KEY` only (no other copy); public half in the server's `authorized_keys`, restricted to `ci-deploy.sh` | replace with §19.17 |
| Other GitHub Actions secrets | `DEPLOY_HOST`, `DEPLOY_KNOWN_HOSTS` (not secret values, kept as secrets so they stay out of logs) | the registry token is created per run by GitHub |
| Play service-account key (JSON) | owner's PC, git-ignored (`zey-drive-mobile/google-*-key.json`) | used by `eas submit`; better stored in EAS |
| Android upload key / Play app signing | EAS credentials / Google Play | `eas credentials -p android` |
| `SENTRY_AUTH_TOKEN` | EAS secret environment variable | |
| Local developer secrets | `zey-drive-be/.env`, `zey-drive-mobile/.env`, `.devdb/credentials.txt` | git-ignored |

---

## 13. Running the business: backoffice tasks

**[ADMIN_MANUAL.md](ADMIN_MANUAL.md) explains every backoffice page step by step, with pictures, for people who are not developers.** This section is the short technical version.

Sign in at `https://www.zeydrive.com/en/backoffice` with a staff account (admin, co-owner or data entry). Step-by-step versions of these tasks are in [§19](#19-step-by-step-procedures-runbooks) (§19.8–19.12, 19.15, 19.16, 19.18, 19.21, 19.22).

- **Staff accounts:** Users → open a user → set the role (`admin`, `co_owner`, `data_entry`; who can do what: §6.4). Deactivating a user takes effect immediately.
- **Review queue** (admins): Content → Review. Approve or send back questions and new signs, mark staff edits as checked. The badge shows the count.
- **Publish content:** Content → Releases → publish. Required for any content change to reach the app.
- **Payments:** Billing → Payments: approve or reject transfers that Veritas could not confirm; record refunds (§19.22). Billing → Payment methods: switch channels on/off and maintain the **receiving accounts** (the bank/Telebirr accounts learners pay into; replace any placeholder accounts before launch). Billing → Packages: prices (placeholder prices were seeded) and lengths: months, years, lifetime or days (*Period* → 1 day, 7 days, or *Custom…* `N_DAY`, for example `14_DAY`). An active package is shown to every learner: for a private test keep it inactive, or switch it off right after. Billing → Revenue: totals and CSV. Settings → Payments: *Transfer valid for (hours)* (`payment.max_transfer_age_hours`, 48): how old a transfer may be when its receipt is checked, and how long a started payment stays open. *How-to-pay video (YouTube link)* (`payment.help_video_url`): the video shown above the payment steps in the app (from the first build after 1.0.3) and on the website; empty = no video. Use a public or unlisted video that allows embedding. No app update or content release is needed to change it. **One receipt gives access once:** approving a payment whose receipt another payment already used (or is still waiting with) is refused with that payment's reference; reject one of them first. Rejecting a payment frees its receipt for the person who really paid.
- **Grant access manually:** Users → user → Entitlements (no payment row is created).
- **Referrals:** Billing → Referrals: approve, suspend or reject partners, set their discount and commission %, and mark commissions paid (§19.21).
- **Support:** Support inbox for learner messages (replies go out by email).
- **Issues:** Tracking → Issues, for all staff. *List* filters by status, severity, category, source, who logged it and who it is assigned to; *Summary* counts them by staff member, severity, category and source. Learners report problems from the website (`/report`, the footer, Help) and the app (Help & contact → Report a problem), and from the link under a question. The badge counts new ones (admins and co-owners). Learners are not sent an answer from here: to reply, use the phone or email on the issue. Issues can carry pictures (screenshots; staff can also paste one). The files are in the media volume under `issues/`, **which the nightly backup does not include** (it dumps the database only), and they are not public.
- **Settings:** lease and device settings (`system_config`).

---

## 14. Known issues, risks and open decisions

At the time of writing. The full backlog is `ISSUES.md`; the latest state is at the end of `WORKLOG.md`.

**About `ISSUES.md`.** It is the to-do list of known problems and open decisions, kept at the repository root. Sections: *Before public launch* (must be done before the app is opened to the public, for example making the repository and images private), then *Content*, *Backend*, *Mobile*, *Web and backoffice*. Each item is a checkbox with the date it was found and enough detail to act on it. Rules: add new items at the end of their section; when something is fixed, tick it (`[x]`), add the date and a few words on how, and **don't delete it** (the history stays readable); record the work itself in `WORKLOG.md`. Before a launch or a release, read the open items (`- [ ]`) of *Before public launch* first.

### Security

- After logout, the access token in hand stays valid for up to 15 minutes (it is not checked against the session), the normal trade-off of short-lived JWTs. Deactivation is different: every request loads the user, so a deactivated account is refused at once.
- Error responses include messages (`server.error.include-message: always`); stack traces are never included.
- The **store-review account** (in `AUTH_REVIEW_EMAILS`) has lifetime premium and a password login. After store review, rotate its password or empty the variable.
- Paid book text and premium questions (with answers) are inside the offline pack: in the APK itself, and published packs can be downloaded from `/api/v1/content/packs/...` without an account. A determined person can extract them (accepted trade-off of offline-first; the premium gate is the lease and the online API, not secrecy of the pack).
- The repository is public and already contains the server address and the seeded default admin login (changed in production; still the default in any fresh database). The container images are public too. Making both private is a launch item in `ISSUES.md`.

### App and store

- App 1.0.3 is on the internal testing track (2026-12-26) and still has to be tried on a phone from the Play install.
- Google sign-in on Android works from the store build. If Play ever adds a new signing key, its SHA-1 needs an Android OAuth client in Google Cloud, or Google sign-in breaks for that build.
- iOS: no iOS Google client, no App Store Connect app; `eas.json` still has the old Apple ids. Apple's in-app purchase rules are a risk for selling access outside the App Store: Android first.
- Phones that ever installed a developer build with a higher pack version (v15) won't accept production packs: reinstall them.

### Payments and providers

- ArifPay keys are missing (online payment off). SMS sign-in works in production. Payments (a real Veritas receipt end to end) are still to be tested by the owner.
- Receiving accounts and package prices must be checked before launch.
- Refunds are not recorded; manual grants create no payment row.

### Content

- The owner still has to review the chapter and question review lists in `_handoff/` and about 193 `[CONFIRM]` facts.
- The names of the 63 non-warning signs, all om/ti/en interface text, legal pages, email templates and store captions were drafted without a native speaker: they need review.
- Licence categories differ from Proclamation 1074/2018 (DRY3 missing); the exam pass mark is unconfirmed (50 questions / 60 minutes are confirmed); book page 128 missing from the scans; a few images need replacing (see `ISSUES.md`).
- Backoffice edits and the content files can drift apart. The importer no longer overwrites backoffice edits without a choice (§9.3), but the files still have to be updated by hand.

### Engineering debt

- No staging, no website tests. Deploys run from GitHub (§10.2), but changes to `deploy/` and content still go by file copy.
- Legacy names everywhere (`habeshadrive`, `theorytest`, `ethio-drive`). Renaming the Java package is safe but large; renaming the app package, link schemes, Sentry org or EAS project is **not** safe without a migration plan.
- The rate limit (100/min) is low for staff using the backoffice heavily.

---

## 15. Which documents to trust

| Trust (current) | Use with care (partly stale) |
|---|---|
| `HANDBOOK.md` (this file), `ADMIN_MANUAL.md` (backoffice pages, for staff) | `IMPLEMENTATION_PLAN.md` (plan, not current state) |
| `WORKLOG.md` (what was done), `ISSUES.md` (what is still open, see §14) | `_handoff/HANDOVER.md` (content-work recipe; machine-specific details) |
| `CONTRACT.md` (formats, algorithms, API rules) | `_handoff/BE-*.md`, `M-*.md`, `W-*.md` (build-phase reports) |
| `deploy/README.md`, `zey-drive-content/README.md`, `store-assets/play/README.md` | `zey-drive-be/docs/legacy-migrations/` (old SQL, kept for reference only) |
| `application.yml`, `.env.example`, `deploy/*.env.example`, `eas.json` | |

The old documents from the UK fork (`zey-drive-be/START_HERE.md`, `docs/`, `zey-drive-fe/docs/`, `zey-drive-mobile/project_context.md` and others) were deleted on 2026-12-23; git history still has them.

When code and documents disagree, the code wins; then fix the document.

---

## 16. Working conventions

- **Git:** one monorepo, work on `main` or short branches; small, descriptive commits ("Backend: …", "Website: …", "App 1.0.1: …", "Notes: …"). Deploy only committed code.
- **Write it down:** every change, deploy and decision gets a short dated entry in `WORKLOG.md`; every new problem goes into `ISSUES.md`.
- **Secrets:** never in git, logs, screenshots or chat. Read server secrets into shell variables instead of printing them.
- **Formatting:** don't run Prettier over the code base (it would rewrite many files). Keep each file's existing line endings (some are CRLF, some LF).
- **Content:** the official book is the only source; our own wording; Amharic first.
- **App version:** +0.01 per store build; the licence key never changes.
- **Database:** never edit an applied migration; add a new one.
- **Android native changes** go into config plugins, not the generated `android/` folder.
- **Mock draw:** change `mockDraw.ts` and `MockDrawService` together, with the parity test.

---

## 17. Handover checklist (accounts and access)

The new owner of operations needs access to each of these. The current owner should transfer or share them through a password manager, never by chat or email.

- [ ] GitHub repository `zekariass/ethio-drive` (collaborator or transfer), including its Actions secrets and variables (§10.2) and the container images under the owner's *Packages*
- [ ] VPS provider account, plus your own SSH key added to `~ubuntu/.ssh/authorized_keys`
- [ ] Domain registrar and Cloudflare (DNS and R2)
- [ ] Google Play Console (developer account, app `com.zeydrive.app`)
- [ ] Google Cloud project with the OAuth clients
- [ ] Expo account / EAS project `zey-drive` (owner `zekariasn`), including credentials and environment variables
- [ ] Sentry organisation `habesha-drive`
- [ ] ZeptoMail, SMS Ethiopia, Veritas, ArifPay (and AfroMessage / verify.et if used) accounts
- [ ] Password-manager entries: `deploy/.env`, `deploy/backend.env` (including the licence signing key), R2 keys, production admin login, review account, Play service-account key, Android keystore details
- [ ] A personal admin account in the backoffice (instead of sharing the bootstrap admin)
- [ ] Confirm the nightly backup and run `restore-test.sh` once yourself

---

## 18. Glossary

| Term | Meaning |
|---|---|
| Content pack | gzipped JSON of all published content for one language, versioned by release |
| Release | a published snapshot of the content; phones update to the highest release |
| Bundled pack | the pack built into the app (`pack-am.zdpack`) so it works offline on first launch |
| Lease | signed, time-limited proof of premium access that the app checks offline (Ed25519 JWS) |
| Entitlement | the server record that a user has premium access until a date (or lifetime) |
| Outbox / sync | queue of learner events stored on the phone and pushed to the server later |
| Data entry | the content-staff role; can edit content but not publish or touch billing |
| Co-owner | data entry plus new signs (an admin approves them), payments (approve or reject waiting ones), payment methods (read only), referrals, revenue totals and support (§6.4) |
| Review queue | admin page listing questions and new signs waiting for approval and staff edits to check |
| Licence category | the type of driving licence (motorcycle, automobile, taxi, public transport, dry/liquid cargo); filters chapters and topics. `ALL` = no filter |
| Topic | a practice group of questions linked to book sections |
| Fact checklist | per-section list of testable facts used to make sure questions cover the book |
| Santim | 1/100 birr; all amounts are stored in santim |
| Veritas | Ethiopian service that verifies bank and Telebirr transfer receipts |
| ArifPay | Ethiopian online payment gateway (hosted checkout) |
| EAS | Expo Application Services: cloud builds and store submission |
| CI | the GitHub Actions workflow `ci.yml` that checks every push (tests, type checks, build) |
| Deploy workflow | the hand-started GitHub Actions workflow `deploy.yml` that builds the images and puts them on the server |
| GHCR | GitHub Container Registry (`ghcr.io`), GitHub's free store for Docker images; holds `zeydrive-backend` and `zeydrive-web` per commit |
| Dry run | an import that only checks the files and writes nothing |
| Backoffice edit (import) | an item whose current version was made in the backoffice; an import asks before overwriting it |

---

## 19. Step-by-step procedures (runbooks)

Each procedure says when to use it, what you need, the steps, how to check the result and what to do if it fails. Commands marked *on the server* run after `ssh -i ~/.ssh/zeydrive-vps -o IdentitiesOnly=yes ubuntu@<server>` and `cd /opt/zeydrive/app/deploy`. After every procedure that changes production, add a dated line to `WORKLOG.md`.

### 19.1 Deploy the backend and/or the website (normal way)

When: code in `zey-drive-be/` or `zey-drive-fe/` changed. Needs: push access to the GitHub repository.

1. Commit the change and push it to `main`. Wait for the **CI** run of that push to turn green (GitHub → Actions → CI). If it is red, fix it first; Deploy would stop on the same checks anyway.
2. If the change adds a database migration (`zey-drive-be/src/main/resources/db/migration/V…`), back up the database first: *on the server* `cd /opt/zeydrive/app/deploy && bash scripts/backup.sh` (§19.13), then check that it printed `backup ok`.
3. Open GitHub → **Actions** → **Deploy** (left list) → **Run workflow** (right). Branch `main`. *What to deploy*: `backend`, `web` or `both`. Leave *version* empty. Press **Run workflow**.
   From a terminal instead: `gh workflow run deploy.yml -f target=both`, then `gh run watch`.
4. Wait about 7 minutes. The run shows four parts: *Checks* (about 1.5 minutes), *Build backend image* and *Build website image* (about 3.5–4 minutes, in parallel), *Deploy to the server* (about 1 minute). The backend restart makes the API unavailable for about 45 seconds; the website for a few seconds. (Times from the first run, 2026-12-23.)
5. When it is green, open the run's *Deploy to the server* step: it ends with `DEPLOY OK (both <commit>)`, and each service says `live`.
6. Check by hand:
   - `https://www.zeydrive.com/am` loads; sign in to `https://www.zeydrive.com/en/backoffice`.
   - Try the feature you changed.
   - *On the server* (optional): `docker compose ps` (all `Up`, backend `healthy`), `grep _IMAGE= .env` (shows the new commit id).
7. Write the WORKLOG entry: what, which commit, which run, what you checked.

If it fails:
- **Checks failed**: nothing was built or deployed. Open the red job, fix the code, push, run Deploy again.
- **Build failed**: nothing was deployed. Same as above.
- **Deploy step failed** with `going back to …`: the new version did not become healthy; the server is running the previous version again. Open the step's log (it includes the last 40 lines of the service log), fix, deploy again.
- **Deploy step failed** with `Set the DEPLOY_HOST, DEPLOY_SSH_KEY and DEPLOY_KNOWN_HOSTS secrets` or `Permission denied` or `Host key verification failed`: the GitHub secrets or the server key are wrong; see §19.17.

### 19.2 Roll back to an earlier version

When: a deploy went live but the new version misbehaves.

1. Find the commit id of the last good version: GitHub → Actions → Deploy → the last good run shows its commit; or `git log --oneline`. It must be a commit that was deployed with the Deploy workflow (only those have images).
2. GitHub → Actions → Deploy → Run workflow. *What to deploy*: the part that misbehaves. *Version*: the commit id (short or full). Run.
3. The checks and builds are skipped; only *Deploy to the server* runs (1–3 minutes).
4. Check as in §19.1 step 6, and write a WORKLOG entry.

Caution: if the bad version added a database migration, the old backend may refuse to start against the newer database. The script then puts the newer version back and the run fails. In that case fix forward (a new commit) instead of rolling back.

### 19.3 Deploy without GitHub (fallback)

When: GitHub Actions is unavailable, or for an emergency fix. Slower and riskier: the server builds the image itself (the build needs most of the 4 GB).

1. Commit the change.
2. Copy the source to the server. Simplest: `bash deploy/scripts/push-to-server.sh` from the repository root on your PC (copies `deploy/`, `zey-drive-be/`, `zey-drive-fe/` without secrets; it never touches `deploy/.env` or `deploy/backend.env`). This also makes the server's source copy current, which matters because GitHub deploys do not update it.
3. *On the server*: make compose use a locally built image again: `cp -p .env .env.before-manual && sed -i '/^BACKEND_IMAGE=/d; /^WEB_IMAGE=/d' .env`.
4. *On the server*: `docker compose build backend && docker compose up -d backend` (then the same with `web` if needed). One at a time.
5. Check: `docker compose ps`, `docker compose logs --tail 100 backend` (look for `Started TheoryTestApplication`), the website, the changed feature. WORKLOG entry.
6. The next GitHub Deploy sets the `_IMAGE` lines again by itself.

### 19.4 Change server setup files (`deploy/`)

When: `deploy/docker-compose.yml`, `deploy/Caddyfile` or a script in `deploy/scripts/` changed. GitHub Deploy does **not** copy these.

1. Commit the change.
2. *On the server*, back up the file: `mkdir -p /opt/zeydrive/<change>-before.bak && cp -p <file> /opt/zeydrive/<change>-before.bak/`.
3. From your PC copy just that file, for example `scp -i ~/.ssh/zeydrive-vps deploy/Caddyfile ubuntu@<server>:/opt/zeydrive/app/deploy/Caddyfile`. For scripts, afterwards *on the server*: `sed -i 's/\r$//' scripts/*.sh && chmod +x scripts/*.sh` (Windows line endings break bash).
4. Check and apply *on the server*:
   - compose file: `docker compose config -q` (no output = valid), then `docker compose up -d` (recreates only what changed).
   - Caddyfile: `docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile`, then `docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile`.
5. Check the sites load. WORKLOG entry.

### 19.5 Change a backend setting or secret (`backend.env`)

When: a key changes (SMS, ZeptoMail, Veritas, ArifPay …) or a switch (`AUTH_*`, `BILLING_*`).

1. *On the server*: `cp -p backend.env /opt/zeydrive/backend.env.before-<change>` (it stays mode 600).
2. Edit: `nano backend.env`. One `NAME=value` per line, no quotes, no spaces around `=`. Never paste the value into chat, email or the WORKLOG.
3. Apply: `docker compose up -d backend` (recreates the container with the new values; `restart` would **not** reload them). About a minute of API downtime.
4. Check: `docker compose ps` shows `healthy` after about a minute; `docker compose logs --tail 50 backend` has no errors; try the feature (for example send yourself an SMS code).
5. WORKLOG entry: which variable changed (never its value).

Special cases: changing `JWT_SECRET` signs everybody out. **Never** change `LICENSE_SIGNING_PRIVATE_KEY` / `LICENSE_SIGNING_KEY_ID` (§3.4).

### 19.6 Change a public website value

When: `GOOGLE_CLIENT_ID`, the domain, the iOS app link or the default jurisdiction changes. These are baked into the website at build time.

1. *On the server*: change the value in `deploy/.env` (keeps manual builds right).
2. GitHub → Settings → Secrets and variables → Actions → **Variables**: set the same value (`DOMAIN`, `GOOGLE_CLIENT_ID`, `DEFAULT_JURISDICTION_ID`, `IOS_APP_URL`).
3. Deploy the website (§19.1, target `web`).

### 19.7 Fix content: which way?

- **A typo or small fix in one question, section or sign** → backoffice (§19.8). Fast, no files.
- **Many changes, a new chapter, new questions in bulk** → files and import (§19.9 or §19.10).
- Either way, learners see nothing until a **release** is published (§19.11).
- Keep the two in step: while the owner works with files, copy any backoffice fix into the files too, or the next import will ask about it (§9.3).

### 19.8 Fix content in the backoffice

1. Sign in at `https://www.zeydrive.com/en/backoffice`.
2. Content → **Questions**, **Book** or **Traffic signs** → find the item → edit → save.
   - Content staff: a new or changed question goes to *in review*; an admin approves it in Content → **Review**. A new sign added by a co-owner also waits there for approval. Section and sign edits go live in the database at once and appear in Review for an admin to check.
   - A co-owner's new sign stays hidden until an admin approves it in Review.
   - A picture uploaded in Content → **Media library** is not shown to learners by itself: a sign, question or book page has to use it. The library marks pictures *Not used yet* and can filter on them; open one to start a sign with it.
   - Nobody's change reaches the phones before step 3.
3. Publish a release (§19.11).

### 19.9 Import content files from the backoffice (the "Import" page)

When: you changed files in `zey-drive-content/` and want them in production without the server command line. Admins only.

1. Check the files locally: from `zey-drive-content`, `node tools/validate-questions.js` (must end without errors).
2. Make a zip of the `zey-drive-content` folder without `dist/` (Windows: right-click the folder → Send to → Compressed (zipped) folder). Only the changed files are also fine, as long as every picture they use is included or already uploaded.
3. Backoffice → Content → **Import** → *Choose zip* → **1 · Dry run**. Nothing is written.
4. Read the result:
   - **Errors**: fix the files, zip again, dry run again. Import stays locked until the dry run passes.
   - **Warnings**: read them; they do not block.
   - **"N item(s) were changed in the backoffice"** (yellow panel): those items were edited in the backoffice after the files last wrote them. Choose **Keep the backoffice version** (they are skipped; copy the fix into the files later) or **Replace with the file version** (the backoffice change is lost; the change log still shows it). Import stays locked until you choose.
5. **2 · Import** → confirm. It runs in one transaction: all or nothing.
6. Publish a release (§19.11). Commit the content files to git.

### 19.10 Import content files on the server (command line)

When: you work from the repository and the server, or the browser upload fails (its limit is 50 MB; the whole content folder is about 11 MB, so normally either way works).

1. Check the files locally (`node tools/validate-questions.js`).
2. Copy the changed files to the server's content copy, keeping the folder structure, for example `scp -i ~/.ssh/zeydrive-vps zey-drive-content/questions/1.1.2.yaml ubuntu@<server>:/opt/zeydrive/content/questions/`. That copy must stay equal to the repository.
   **Faster for a few files** (a full import took about an hour; a few files take seconds): also put just the changed files, with the same structure, into a separate folder such as `/opt/zeydrive/content-partial/` (include the pictures they use if those are new), and in steps 3 and 4 add `-v /opt/zeydrive/content-partial:/partial:ro` after `run --rm` and use `--content.import.path=/partial`. Delete the folder afterwards.
3. *On the server*, dry run:
   ```bash
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content --content.import.dry-run=true
   ```
   The end of the output says `DRY RUN OK` or lists `ERROR` lines (file :: code :: reason). Lines starting with `EDITED` are items changed in the backoffice.
4. Import:
   ```bash
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content
   ```
   If there were `EDITED` lines, add `--content.import.backoffice-edits=keep` (skip them) or `--content.import.backoffice-edits=replace` (overwrite them); without it the import refuses and writes nothing. It ends with `IMPORT OK`.
5. Publish a release (§19.11). Commit the content files to git. WORKLOG entry.

### 19.11 Publish a content release

1. Backoffice → Content → **Releases** → **Publish new release** (optionally write release notes) → **Publish**.
2. The new version appears at the top of the list.
3. The website shows the change at once. Phones download it at their next check (every 12 hours, on Wi-Fi by default). To get it right away on a phone: app → Profile → **Offline content** → **Check for updates** → **Update now**.
4. Before the next app store build, bundle this release into the app (§11 step 1).

### 19.12 Make someone content staff or admin

There is no separate admin registration: a person creates a normal account and an existing admin changes its role. Staff sign in like everyone else: Google, phone, or email and a 6-digit code. Locked out of the admin account: §19.23.

1. The person signs in once at `https://www.zeydrive.com/en/login`. This creates a normal account.
2. An admin opens Backoffice → **Users**, finds the account, opens it, **Role** → `data_entry` (content staff), `co_owner` (content staff who also add signs, handle payments, referrals and support, and see revenue totals) or `admin` (exact limits: §6.4) → **Change role**.
3. The person signs out and signs in again the same way. The backoffice is at `/en/backoffice`.
4. Check the menu. Data entry sees **Issues** and **Content** (without Review, Import and Translations). A co-owner also sees **Payments**, **Payment methods**, **Referrals**, **Revenue** and **Support**. Neither can publish a release or open Users or Settings.
5. To remove access: set the role back to `student`, or **Deactivate** the account (takes effect immediately).

### 19.13 Check last night's backup, prove it can be restored

1. *On the server*: `tail -5 /var/log/zeydrive-backup.log`. Expect `off-server copy ok: r2:zeydrive/zeydrive-<date>.sql.gz` and `backup ok: backups/zeydrive-<date>.sql.gz`. (One `NotImplemented` retry line before it is normal.)
2. `ls -lh backups/` shows one file per day (about 2 MB each).
3. Every few months, and after any change to backups: `bash scripts/restore-test.sh`. It loads the newest dump into a temporary database, prints row counts (users, payments, questions, …) and deletes the temporary database. It ends with `restore test OK`. The live database is not touched.
4. Make a backup by hand (before a risky change): `cd /opt/zeydrive/app/deploy && bash scripts/backup.sh`. It overwrites today's file, which is fine.

### 19.14 Restore the database from a backup (emergency only)

This replaces **all** production data with the backup: everything written since (sign-ups, payments, progress) is lost. Do it only when the database is broken or wrongly changed, and write down why.

1. *On the server*, stop the backend so nothing writes: `docker compose stop backend`.
2. Save the current state, even if broken: `docker compose exec -T db pg_dump -U zeydrive --no-owner zeydrive | gzip > backups/before-restore-$(date +%F-%H%M).sql.gz`.
3. Pick the dump: `ls -lh backups/`. If the server's copies are gone, fetch one from R2: `rclone --config /opt/zeydrive/rclone.conf copy r2:zeydrive/zeydrive-<date>.sql.gz backups/`.
4. Prove that dump works first: `bash scripts/restore-test.sh backups/zeydrive-<date>.sql.gz`.
5. Replace the database:
   ```bash
   docker compose exec -T db psql -U zeydrive -d postgres -c "DROP DATABASE zeydrive" -c "CREATE DATABASE zeydrive OWNER zeydrive"
   gunzip -c backups/zeydrive-<date>.sql.gz | docker compose exec -T db psql -U zeydrive -v ON_ERROR_STOP=1 -q -d zeydrive
   ```
6. Start the backend: `docker compose start backend`; wait until `docker compose ps` shows `healthy`; sign in to the backoffice and look at recent users and payments.
7. WORKLOG entry: why, which dump, what was lost.

Pictures and published packs live in the `media` volume, not in the dump; they are not affected.

### 19.15 Payments that need an admin

1. Backoffice → Billing → **Payments**. Search by reference, phone, email or transaction id.
2. Open a payment waiting for review. Compare the receipt (amount, receiver name and number, date) with the receiving account and the package price. The window shows why it was flagged, what the learner typed, their message if they asked for a check, and the sender, receiver, amount and date on the receipt when Veritas could read it. If Veritas could not read it, look for the money in the bank or Telebirr statement and approve only if it arrived.
3. **Approve** gives the learner premium at once; **Reject** asks for a reason (write it so the learner understands it).
4. Billing → **Payment methods**: keep each receiving account's holder name exactly as it appears on Telebirr and bank receipts; otherwise masked receipts always end up here for review (§3.6). Replace any account marked *placeholder*.

### 19.16 Give or remove premium by hand

1. Backoffice → **Users** → open the user → **Premium access** → **Grant access**: lifetime, or a subscription with start and end dates. No payment row is created.
2. To end it: change that entitlement's status (for example to canceled). The app keeps premium until its offline lease ends (up to 14 days, 60 for lifetime).

### 19.17 Replace the GitHub deploy key or fix its secrets

When: a deploy fails with `Permission denied`, `Host key verification failed` or missing secrets, or the key may have leaked.

1. On your PC: `ssh-keygen -t ed25519 -N "" -C github-actions-deploy -f ./gh_deploy` (creates `gh_deploy` and `gh_deploy.pub`).
2. *On the server*: `cp -p ~/.ssh/authorized_keys ~/.ssh/authorized_keys.bak`, then `nano ~/.ssh/authorized_keys`: delete the old line ending in `github-actions-deploy` and add one line: `restrict,command="/opt/zeydrive/app/deploy/scripts/ci-deploy.sh" ` followed by the whole content of `gh_deploy.pub`.
3. On your PC, in the repository folder: `gh secret set DEPLOY_SSH_KEY < gh_deploy`. If the server address changed: `printf '%s' '<server address>' | gh secret set DEPLOY_HOST` and `ssh-keyscan -t ed25519 <server address> | gh secret set DEPLOY_KNOWN_HOSTS` (check the scanned key against the one you see when you log in).
4. Delete `gh_deploy` and `gh_deploy.pub` from your PC.
5. Test: `ssh -i ~/.ssh/zeydrive-vps ubuntu@<server>` still works for you (your own key is a different line), and a Deploy run passes.

### 19.18 Change the exam rules (questions, minutes, pass mark)

1. Backoffice → **Mock tests** → the licence category → set the number of questions, minutes and **Pass mark** → save.
2. Takes effect for new online mock tests at once; the app gets the new rules with the next content release (§19.11).

### 19.19 Server health, logs and common problems

*On the server*:

| Symptom | Check | Fix |
|---|---|---|
| Site or API down | `docker compose ps` | `docker compose up -d` starts anything stopped |
| API errors | `docker compose logs --tail 200 backend` | look for `ERROR`; a bad setting → §19.5 |
| Slow or killed services | `docker stats --no-stream`, `free -h` | restart the service; if it repeats, the server needs more memory |
| Disk full | `df -h`, `docker system df` | `docker image prune -f`; old dumps older than 14 days are deleted by the backup itself |
| HTTPS certificate | `docker compose logs --tail 50 caddy` | Caddy renews by itself; DNS must still point at the server with the Cloudflare proxy **off** |
| After a server reboot | `docker compose ps` | containers restart on their own (`restart: unless-stopped`) |

### 19.20 Give a new developer access

1. GitHub: Settings → Collaborators → add their account (they can then push and run Deploy).
2. Server: they send their **public** SSH key; *on the server* append it as one new line to `~/.ssh/authorized_keys` (no `restrict` prefix for a person). Never share the owner's private key.
3. Backoffice: create a personal admin account for them (§19.12).
4. Point them to this handbook, `WORKLOG.md` (last entries) and `ISSUES.md`.

### 19.21 Referral partners and commissions

1. **New applications:** Backoffice → Billing → **Referrals** → Partners → filter *Pending*. Open one, check who they are (phone, social link, note). Set the **discount %** (what learners save, up to 90) and the **commission %** (what the partner earns), then **Approve**. Their code works at once; until then it is refused everywhere. **Reject** if not suitable (they may apply again).
2. **Add a partner yourself:** **Add partner** → name, type, percentages, contact and payout details. Leave the code empty to generate one from the name, or type one. To let them see their dashboard on `/partner`, enter the email of their Zey Drive account in *Linked account (email)*.
3. **Stop a partner:** open them → **Suspend**. Their code stops working for new payments; payments already started keep their price, and no commission is recorded for payments that succeed while suspended. Approve again to resume.
4. **Pay commissions:** Referrals → **Commissions** → filter *Owed* (optionally one partner). Pay the partner outside the system (Telebirr or bank, using their payout details), then tick the rows → **Mark paid** → enter the transfer reference. The partner sees it as paid.
5. **Cancel a commission** (for example the payment was refunded or was fraud): the row → **Cancel** → a reason → **Cancel commission**. Only owed ones can be cancelled. Recording a refund on the payment (§19.22) cancels it automatically.
6. The code of a partner cannot be changed once a payment used it (the old links would break).

### 19.22 Refund a payment

1. Send the money back first: Telebirr or bank transfer to the learner, or a refund in the ArifPay dashboard for an online payment. Note the transaction number.
2. Backoffice → Billing → **Payments** → filter *Succeeded* (or find the learner under Users → Payments) → open the payment → **Refund…**.
3. Enter the **reason** and the **refund transfer reference** → **Record refund**. It cannot be undone.
4. The box that appears says what changed: access ended, or shortened (only this payment's time is removed when other payments extended the same access), or unchanged (for example a month bought while the learner already had lifetime); and whether the partner's commission was cancelled. If the commission was **already paid**, recover it from the partner by hand.
5. The learner's app may keep premium offline until its current offline pass ends (at most the package's offline days); it is not renewed. Refunded payments are listed under the filter *Refunded* and are not counted as revenue.

### 19.23 Get back into the backoffice

Use when nobody can sign in as admin. The website asks staff for no password, so this means the admin's Google account, phone or mailbox is out of reach. Try in this order.

1. **Email code.** If the admin account's email receives mail, sign in with it and the 6-digit code (not checked for `admin@zeydrive.com`).
2. **Another admin account**, if there is one, can do everything.
3. **Last resort: give your own account the admin role in the database.** Sign in to the website once as a normal user. Then, *on the server:*
   ```bash
   cd /opt/zeydrive/app/deploy
   docker compose exec db psql -U zeydrive zeydrive
   ```
   At the `psql` prompt, with your own email (for a phone account match on `phone_number`, written `251…`):
   ```sql
   UPDATE users SET role = 'admin'
   WHERE lower(email) = lower('you@example.com') AND deleted_at IS NULL;
   ```
   It must report `UPDATE 1`. Type `\q`, sign out of the website and sign in again. Add a WORKLOG entry.

To avoid needing step 3, keep a second admin account that signs in with your own Google account or phone.

The password of the bootstrap admin (`admin@zeydrive.com`, in `/opt/zeydrive/admin-password.txt`) is now only for API access (§10.5). Keep that account active while you use it that way.
