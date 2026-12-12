# Handover: Zey Drive content work (2026-12-11, 20:55)

Read this first, then `WORKLOG.md` (last entries), `ISSUES.md` (backlog) and `CONTRACT.md` §2 and §2.1 (content format).

## Where we are

- The book reading material is being rewritten in our own Amharic. Same facts, different wording, gender-neutral voice, spelling normalised. Evident misprints are written as their intended meaning and logged.
- **Done: all 10 chapters** (213 sections), in `zey-drive-content/book/ch01` … `ch10`. Every chapter has a review list in `_handoff/content-chNN-review.md` for the user.
  - **Intended rule: only ch01 is free.** For now, by the user's request (2026-12-11), **all chapters are free for testing**: `isFree: true` with a `# TEMP (testing)` comment in ch02–ch10 `_chapter.yaml`. Revert to `false` before any release (it is in `ISSUES.md`). **All practice topics are also TEMP free** (`isFree: true` with a `# TEMP (testing)` comment in `topics.yaml`; only `signs` should be free). New chapters 8–10: keep `isFree: true` until the user says to lock them.
  - Each chapter has a review list for the user in `_handoff/content-ch0N-review.md`. The user has not reviewed any yet.
- **Questions:** chapter 1 is done, with 538 questions (release v13). The method: a fact checklist per section in `zey-drive-content/facts/`, questions citing facts in `sourceRef`, and `tools/question-coverage.py` must show every testable fact covered. The shared writer brief is in the README ("Fact checklists") and the review list is `_handoff/questions-ch01-review.md`. **Next:** chapter 2 questions, the same way (the user wants every concept covered). Then 3–10.
- **Other open items (the user decides):** review the chapter lists, revert the TEMP all-free flags before release, figures (9 placeholders plus the chapter 1 figures to link). Chapters 6–10 are licence-specific (`licenceCategories` in `_chapter.yaml`). The new default licence "ሁሉም" (code `ALL`, no filter) shows them all. A phone that already chose another licence keeps it: switch it with the pill on the Home screen.
- Published content on the dev DB is **release v14** (213 sections plus 538 chapter 1 questions; all chapters and all topics free for testing; "All" licence is the default). The phone has pack v14.
- **Git:** one monorepo at the project root (`main`, remote `origin` = https://github.com/zekariass/ethio-drive.git). It was committed and pushed on 2026-12-11 (21:35 first commit 1055821; 23:30 second commit 6a528fa with chapters 7–10). Commit and push only when the user asks. `.env`, `.devdb/`, `ngrok*.yml`, `dist/`, `node_modules`, `materials/` (all of it, by the user's decision) and `_backup/` are ignored. The old per-repo histories are in `_backup/old-git/`.

## Remaining chapters (sources in `materials/transcribed/`)

| Ch | Source | Book pages | Notes |
|---|---|---|---|
| 6 | `6.md` | 152–162 | **FIG-6.3-01..04**, the four package-handling symbols on p.156. Link them with the figures pattern below; placeholders are fine. Section number 6.3 is printed twice (the second set comes after 6.5, so it is probably 6.6). Decide on a number, log it, and keep the numbers unique. |
| 7 | `7.md` | 163–175 | No pictures. The fuel flash and vapour temperatures on p.163 and p.171 disagree; flag this. |
| 8 | `8.md` | 176–182 | No pictures. On p.182, "ከልክ በላይ አለማጨስ" probably means "not overloading". On p.181 the conflict-style definitions contradict their labels. |
| 9 | `9.md` | 183–198 | Motorcycles. p.197 says keep to the **left** edge, but Ethiopia drives on the right, so write "right" and flag it. On p.191, "3 minutes" should be 3 seconds (p.192). |
| 10 | `10 to 10.2.7.md` + `10.3 to end.md` | 199–224 | Page 213 is shared between the two files. Flagged: the idle time on p.203, hill start on p.214, the 40 cm parking rule on p.220, and the night-driving ban on p.221. |

The full source-issue lists are in the transcriptions' "Transcriber notes" and in the `WORKLOG.md` transcription entries.

- **Chapter titles:** check each `_chapter.yaml` title against the print. Ch05's title was wrong ("አደጋዎችን"), and the others may be too. The print uses "እና" where the YAML has "ና", which is acceptable.
- **Topics:** `zey-drive-content/topics.yaml` links every chapter's sections (ch6 dry-cargo, ch7 liquid-cargo, ch8 passenger, ch9 motorcycle, ch10 trailers). Add each chapter's section numbers to the matching topic.

## Recipe for one chapter (what was done for 2–5)

1. **Read the source.** `grep -n "^#" materials/transcribed/N.md` gives the section list. Read the transcriber notes at the end.
2. **Write the sections.** Split the chapter into 2 parallel writers (forks), each writing part of `book/chNN/*.md`, one file per section.
   - Front matter: `number`, `title {am}`, `sort` (10, 20, … within the parent), `licenceCategories: []`. No `isFree`, so sections inherit from the chapter.
   - If the chapter has text before X.1, put it in an `N.0` intro section ("መግቢያ", sort 5).
   - A parent heading with no text of its own gets a 1–2 sentence intro plus a list of its subsections, with no new facts.
   - Markdown dialect:
     - Allowed: `##`/`###`/`####` headings, paragraphs, bold and italic, lists, GFM tables (`<br>` allowed), `> **ማስታወሻ:** …` callouts, and `---` (not as the first line).
     - Not allowed: `#` h1, links, code fences, raw HTML.
     - The first paragraph is the free teaser, so it must stand alone.
   - Blank fill-in forms become field lists or tables.
   - Each writer also writes a review fragment (a "Meaning corrections" table: Page | Print says | We wrote | Why, plus Notes) in the scratchpad.
3. **Check the files.** Grep the files for the forbidden dialect (`^# `, `](`, raw tags, code fences) and for un-normalised letters (ሠ ሣ ሥ ጐ ዉ ፀ). Check the front matter.
4. **Update `topics.yaml`** with the chapter's section numbers. Fix the chapter title if needed.
5. **Dry run, then import.** From `zey-drive-be`, with `JAVA_HOME="/c/Program Files/Java/jdk-21" SMS_PROVIDER=dummy STORAGE_PROVIDER=local` set (in Git Bash, wrap the java call in a function because of the space in "Program Files"):
   ```
   java -jar target/theorytest-0.0.1-SNAPSHOT.jar --spring.profiles.active=import --server.port=0 --content.import.path=../zey-drive-content [--content.import.dry-run=true]
   ```
   Expect `DRY RUN OK`, then `created: {sections=N}`. The importer upserts and never deletes.
6. **Publish a release.**
   - Log in: `POST http://localhost:8085/api/v1/auth/login` with `{"email":"admin@zeydrive.com","password":"Admin@123"}`. The token is in `data.accessToken`.
   - Publish: `POST /api/v1/admin/content/releases` with `{"notes":"Chapter N"}`. The next release is v15.
7. **Export:** `java -jar … --server.port=0 --content.export-pack=../zey-drive-content/dist`.
8. **Bundle into the app**, from `zey-drive-mobile`:
   ```
   node scripts/sync-content-pack.js --pack ../zey-drive-content/dist/pack-am.json --media-dir ../zey-drive-content/dist/media
   ```
9. **Restart Metro.** Its file watcher misses changes on this machine.
   - Find the node process on port 8090 with PowerShell `Get-NetTCPConnection`. Check that its command line is `expo … start … 8090`, then `Stop-Process`.
   - Start it again: `EXPO_PUBLIC_APP_ENV=development CI=1 npx expo start --dev-client --port 8090 --clear`, in the background.
   - Confirm `BUNDLED_PACK_VERSION = N` in `http://localhost:8090/index.ts.bundle?platform=android&dev=true&minify=false`.
10. **Phone.**
    - adb is at `$LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe`; the device is `adb-RFCWA13F9BZ-QyTWak._adb-tls-connect._tcp`.
    - Set up the reverse port and relaunch the app:
      ```
      adb reverse tcp:8090 tcp:8090
      adb shell am force-stop com.ethiodrive.app
      adb shell am start -a android.intent.action.VIEW -d "exp+ethio-drive://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8090"
      ```
    - Wait about 45–90 s (the swap can be slow), then check the installed pack. Copy `files/SQLite/content.db` and its `-wal` off the phone with `run-as com.ethiodrive.app cat …`, then read `pack_meta` version and `count(*) from sections`.
    - The Learn tab is at (324, 2110).
    - If the phone is locked, wait for the user. Don't bypass the lock.
    - The user sometimes has a picture-in-picture video open. Leave it alone.
11. **Write it up.**
    - Write `_handoff/content-chNN-review.md`: a "Please confirm first" list, then the writers' fragments.
    - In `ISSUES.md`, change "Chapters 6–10 are not written yet" to the next range and add a "Chapter N points to confirm" line.
    - Add a `WORKLOG.md` entry.

## Figures pattern (for ch6, and ch1 later)

- The key is the transcription ID: `FIG-6.3-01` → `zey-drive-content/media/figures/6.3/01.png`.
- Link it in the text as `![Amharic caption](media:figures/6.3/01.png)`, and describe the figure in the text too.
- Run `python tools/figures.py` (from `zey-drive-content`). It creates marked placeholder images ("ምስሉ በቅርቡ ይጨመራል") for any linked figure that has no file, and rewrites `FIGURES.md`.
- Replacing the file later under the same key needs no text change; phones download it again.
- Real images: put them in place, then run `tools/optimize-media.py`. It uses 768 px for figures and skips placeholders.
- See the "Figures" section of `zey-drive-content/README.md`.

## Running processes I started (stop only these, by PID)

- **Backend** on port **8085**, started from `.env` with these settings:
  - `BACKEND_BASE_URL=http://192.168.1.124:8085`
  - `SMS_PROVIDER=dummy`
  - `STORAGE_PROVIDER=local`
  - `APP_RATELIMIT_APIREQUESTSPERMINUTE=1000`

  The jar is `zey-drive-be/target/theorytest-0.0.1-SNAPSHOT.jar`.
- **Metro** on port **8090** (`expo start --dev-client --port 8090 --clear`).
- **Dev Postgres 17** on port **5433**, in `.devdb/pgdata`. Start and stop it with `.devdb/start.bat` / `stop.bat`. It is not a Windows service, so start it again after a reboot. The database is `zeydrive_dev`, the role is `zeydrive`, and the credentials are in `zey-drive-be/.env`. **Never print the secret values.**
- Ports **8081 and 8082** belong to the user's other projects. Don't touch them.
- The user's own Postgres on **5432** needs a password I don't have. Don't touch it.

## Standing rules

- Never commit or push unless asked. The web folder is not a git repo.
- Keep secrets out of files and output.
- The user must rotate the leaked keys (see `ISSUES.md`).
- When the user is away, use your own recommendations and log the decisions, but still don't commit.
- Treat user info as private.

## Other open items (details in `ISSUES.md`)

- Real images for the 9 figure placeholders (see `zey-drive-content/FIGURES.md`, including 6.3/01–04).
- Link the chapter 1 figures with the figures pattern: FIG-1.1.3-01..20 and FIG-1.1.4-01..23. This was offered to the user, who hasn't asked for it yet.
- Write the questions. Only 12 exist so far, and the user wants our own questions from the book.
- Book page 128 is missing from all the scans. It is needed from the printed book.
- The production DB: the user will create it.
- Set `BACKEND_BASE_URL` properly for real deployments.
- The om and ti translation strings need a native speaker's review.
