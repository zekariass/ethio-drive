# Deploying Zey Drive to one VPS (2 vCPU / 4 GB)

Stack: Caddy (automatic HTTPS) -> website (Next.js) + backend (Spring Boot) -> PostgreSQL 17, all in Docker.
Public addresses: `https://www.<DOMAIN>` (website), `https://api.<DOMAIN>` (backend, used by the app).

## 0. Before you start
- A domain with DNS **A records** for `@`, `www` and `api` pointing at the VPS IP (wait until they resolve).
- Ubuntu 22.04 or 24.04 on the VPS and SSH access.
- Production keys ready (see `backend.env.example`): licence signing key, ArifPay, Veritas, SMS Ethiopia, ZeptoMail, Google client id.
- The mobile app talks to `https://api.<DOMAIN>`: set `BACKEND_BASE_URL` for the EAS production build to that.

## 1. Prepare the server (once)
```bash
# from your PC, in the repo root: copies deploy/, zey-drive-be/ and zey-drive-fe/ (no secrets, no build output)
HOST=ubuntu@<VPS-IP> KEY=~/.ssh/<your-key> bash deploy/scripts/push-to-server.sh
# then on the server
ssh -i ~/.ssh/<your-key> ubuntu@<VPS-IP>
bash /opt/zeydrive/app/deploy/scripts/server-setup.sh                        # Docker, swap, firewall, fail2ban
```
The server copy is a plain file copy, not a git checkout (the repository is public; no deploy key is needed to read it).
Then create a normal user for daily work and disable password SSH login (recommended).

## 2. Configure
```bash
cd /opt/zeydrive/app/deploy
cp .env.example .env                 # DOMAIN, ACME_EMAIL, DB_PASSWORD (openssl rand -hex 24)
cp backend.env.example backend.env   # JWT secret, licence key, provider keys
chmod 600 .env backend.env
```
Generate the licence key pair **once** (on your PC in Git Bash, or on the server):
```bash
bash deploy/scripts/gen-license-key.sh k1
```
It prints the private key for `backend.env` (secret, also save it in a password manager) and the public key as
`EXPO_PUBLIC_LICENSE_PUBLIC_KEYS`, which you set in the EAS `production` environment before the store build.
Never regenerate it after the app is released: leases signed by a new key would not verify in installed apps.

## 3. Start
```bash
docker compose up -d --build         # first build takes several minutes; build one image at a time if memory is tight:
#   docker compose build backend && docker compose build web && docker compose up -d
docker compose ps
docker compose logs -f backend       # wait for "Started TheoryTestApplication"
curl -I https://api.<DOMAIN>/actuator/health   # 404 on purpose (blocked from outside); check inside instead:
docker compose exec backend curl -s http://localhost:8085/actuator/health
```
Flyway creates the schema on first start.

## 4. First things to do after the first start
1. **Admin accounts.** The migrations create two (nobody registers):
   - your own account (V16), if `OWNER_ADMIN_EMAIL` was set in `backend.env` **before the first start**: sign in to the website with Google, or with its email and the 6-digit code, then open `/en/backoffice`;
   - `admin@zeydrive.com` / `Admin@123` (V2). The password is public and the API accepts it. **Sign in as the owner and deactivate this account** (Backoffice → Users) before anyone else can reach the site. The website asks staff for no password, so its password cannot be changed there.

   On your own computer, `AUTH_EMAIL_ENABLED=true` shows the email + password form, so `admin@zeydrive.com` works without mail or Google. Never set that on a live server: it also opens password sign-up to learners.
2. **Load the content** (questions, chapters, signs) into the production database and publish a release:
   ```bash
   # copy the content folder to the server first (from your PC):  scp -r zey-drive-content root@<VPS-IP>:/opt/zeydrive/content
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content --content.import.dry-run=true
   # if it lists EDITED items (changed in the backoffice), add --content.import.backoffice-edits=keep (skip them) or =replace
   docker compose run --rm backend --spring.profiles.active=import,prod --content.import.path=/content
   ```
   Then publish the release in the backoffice.
3. Open `https://www.<DOMAIN>` and sign in to the backoffice.

## 5. Backups (do this before launch)
`scripts/backup.sh` dumps the database every night at 02:00 (cron, user `ubuntu`), keeps 14 days on the server, and copies each dump to Cloudflare R2, deleting off-server dumps older than 30 days. Output goes to `/var/log/zeydrive-backup.log`. One dump is about 2 MB.

Settings live in two private files (mode 600) that are not in git:
- `/opt/zeydrive/backup.env`: `KEEP_DAYS=14`, `OFFSITE_KEEP_DAYS=30`, `RCLONE_CONFIG=/opt/zeydrive/rclone.conf`, `OFFSITE_TARGET=r2:zeydrive` (the line stays commented out until the R2 keys are in).
- `/opt/zeydrive/rclone.conf`: the R2 remote (`[r2]`, type `s3`, provider `Cloudflare`, access key, secret, `endpoint = https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, `no_check_bucket = true`).

**R2 setup (Cloudflare dashboard):** R2 Object Storage, create a private bucket `zeydrive`; Manage R2 API Tokens, create a token with *Object Read & Write* limited to that bucket; copy the Access Key ID, Secret Access Key (shown once) and the account's S3 endpoint into `rclone.conf`, then remove the `#` before `OFFSITE_TARGET` in `backup.env`. Check: `rclone lsd r2:` and run `scripts/backup.sh` once.

**Prove a backup works** (loads the newest dump into a throw-away database, prints row counts, drops it; the live database is not touched):
```bash
bash /opt/zeydrive/app/deploy/scripts/restore-test.sh
```
Do this after any change to the backup setup and every few months. `deploy/backups/` must stay owned by `ubuntu` (the database container mounts it; if Docker ever recreates it as root, `sudo chown ubuntu:ubuntu deploy/backups`).

Not in the dump: `backend.env` and `.env` (keep a copy in a password manager; the licence signing key in it must never be lost or changed after release), and the `media` volume (uploaded images and content packs; re-importing the content folder rebuilds them).

## 6. Updating
**Normal way:** push to `main`, then GitHub → Actions → **Deploy** → Run workflow (`both`, `backend` or `web`). GitHub runs the checks, builds the images, pushes them to its registry (`ghcr.io`) and the server pulls and starts them; if a service does not come up healthy, the previous image is put back. To roll back, run Deploy with *version* = an earlier commit id. Details and the repository secrets it needs: `HANDBOOK.md` §10.2 and `scripts/ci-deploy.sh`.

**By hand** (changes to `deploy/` itself, or if GitHub is unavailable). The server has no git checkout. Copy the changed files of a commit, then rebuild the affected service. If a GitHub deploy ran before, copy *all* source files changed since the last manual copy and delete the `BACKEND_IMAGE=` / `WEB_IMAGE=` lines in `deploy/.env` first, or the build runs older code under the GitHub image name:
1. Check that the server copies of the files you will replace still equal the previously deployed commit (compare sha256).
2. Back them up on the server (`tar -cf /opt/zeydrive/<change>-before.bak/files.tar <paths>`), and back up the database when the change has a migration (`bash scripts/backup.sh`).
3. Copy the new files (`scp` or `tar | ssh`) and verify their hashes on the server.
4. Rebuild and restart, one service at a time:
   ```bash
   cd /opt/zeydrive/app/deploy && docker compose build backend && docker compose up -d backend     # or: web
   ```
5. Check `docker compose ps`, the logs and the health endpoint, then the changed feature.

The step-by-step version with commands is in `HANDBOOK.md` §10.2. A rebuild causes about 30–90 s of downtime for that service.

## 7. Everyday commands
| Task | Command (in `deploy/`) |
|---|---|
| Status / memory | `docker compose ps`, `docker stats --no-stream` |
| Logs | `docker compose logs -f --tail 200 backend` |
| Restart one service | `docker compose restart backend` |
| Database shell | `docker compose exec db psql -U zeydrive zeydrive` |
| Disk usage | `df -h`, `docker system df` (clean: `docker image prune -f`) |

## Notes
- Memory plan (4 GB): database 1 GB, backend 1.2 GB (JVM heap 768 MB), website 0.6 GB, Caddy 0.1 GB, OS the rest, plus 2 GB swap. Watch `docker stats`; if the backend is repeatedly killed, move the website to a second server.
- The database has **no published port**: it is reachable only from inside Docker. Use `docker compose exec` for access.
- `backend.env` and `.env` hold secrets: never commit them, and rotate any key that was ever in the old configs.
- Swagger UI, `/api-docs` and `/actuator/*` return 404 from outside (blocked in `Caddyfile`, disabled in compose).
