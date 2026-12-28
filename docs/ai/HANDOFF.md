# HoReCa project: full hand-off for another AI agent

Written 2026-12-15. Read this first, then `AGENTS.md`, `README.md` and `docs/ai/DEPLOY.md`.
No secrets are in this file. Secrets live in git-ignored files (see "Secrets").

## 1. What this is

An ERP for restaurants and coffee shops (HoReCa): stock, recipes, sales, waste, reports, and (new) AI forecasts.
It is a **university final group project and will not be published**. The demo runs in **Expo Go** (no APK, no cloud
build, no crash reporting). Three parts, three owners:

| Part | Tech | Repo | Owner |
|---|---|---|---|
| Mobile app (this repo) | Expo SDK 58, React Native 0.88, React 19, TypeScript | https://github.com/Husewnberg87/horeca-mobile (private) | the user |
| Backend | Spring Boot (Java 21), PostgreSQL, JWT | https://github.com/fidan-ali/smart-inventory-management-system (public, branch `main`) | teammate |
| AI service | Python 3.13, FastAPI, scikit-learn | https://github.com/leman2307/inventory-intelligence (public) | teammate |

Do not change the teammates' repos. Write notes for them in `docs/ai/NOTES-*.md` instead. Local copy of the backend:
`C:\Users\Huseyn\Documents\horeca-backend` (fast-forwarded to `e8005ad`).

## 2. Working rules (from the user and the repo)

- The user is on Windows, PowerShell. Node is at `C:\Program Files\nodejs` (add to PATH, use `npx.cmd`, set `$env:CI="1"`).
  `npx.cmd` breaks `|` inside jest `-t` patterns.
- **Test-first (TDD)**: list the test cases in plain language, wait for approval, write tests, see them fail, then write code.
- `AGENTS.md`: Expo changes every SDK. Check the versioned docs (https://docs.expo.dev/versions/v58.0.0/) before using any
  Expo/RN API. Use `npx expo install` for packages. Run lint and typecheck before saying "done".
- **Do not commit or push** until the user says so. Commit messages end with
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Ask before outward-facing actions. Never type passwords or secrets into forms; the user does that. Never print secrets in chat.
- Keep the user's email and project details out of external requests.
- Untracked files to keep, never commit or delete: `DESIGN-DIRECTION.md`, `PLAN.md`, `STITCH-PROMPTS.md`, `identity.*`,
  `import-test.json`, `ref/`, `scripts/build-apk.mjs`, `shot-test.png`, `stitch/`, `style-tiles*`.

## 3. Git state

- Branch **`ai-insights`** (AI work lives here so `master` stays clean). Latest commit `0b6b4f7`. Remote `origin`; `ai-insights` is **not pushed**.
- **Everything below marked NEW is uncommitted** (the user said "not now"): `src/api/insights.ts`, `src/features/Insights.tsx`,
  `src/__tests__/insights.test.tsx`, edits to `src/app/(app)/stock-item/[id].tsx`, `src/lib/permissions.ts`,
  `src/features/queries.ts`, `src/__tests__/reports.test.tsx`, `src/i18n/{en,az}.json`, `app.config.js`, `README.md`,
  `test/e2e/journeys.mjs`, `scripts/seed-demo.mjs`, `docs/ai/{DEPLOY,NOTES-ai,NOTES-backend,HANDOFF}.md`.
- `master` still needs the **local-day date fix** (see section 5) if it is ever used with the new backend.

## 4. Mobile app (this repo)

Stack: Expo Router (routes in `src/app/`), TanStack Query 5, Zustand, i18next (English `en.json` and Azerbaijani `az.json`),
Jest 30 with jest-expo, React Native Testing Library 14, React Compiler on.

Key places:
- `src/app/(app)/...` screens. `stock-item/[id].tsx` shows one item: stock card, action buttons, **Forecast card**, history.
- `src/api/` HTTP clients. `src/api/insights.ts` (NEW) calls the AI service.
- `src/features/` features. `Insights.tsx` (NEW) is the forecast card. `queries.ts` holds query hooks and date helpers.
- `src/lib/permissions.ts` role rules. New action `viewSuggestions` (manager only).
- `src/i18n/` translations. `test/` holds fakes and helpers; `src/__tests__/` holds the tests.
- `scripts/seed-demo.mjs` fills a backend with demo data. `test/e2e/journeys.mjs` is the emulator journey script.

Config (read by Expo from `.env.local`, git-ignored):
- `EXPO_PUBLIC_API_URL`: backend base address ending in `/api/v1` (required in production builds).
- `EXPO_PUBLIC_AI_URL`: AI service address. **Empty means "no AI"**: the Forecast card is hidden.
- `app.config.js` validates both in release builds: they must be `https://`, unless `ALLOW_HTTP=1` and `http://`.
- `.env.local` currently points at the **hosted** servers. The old local setting (`http://localhost:8080/api/v1`) is saved in
  `.env.localhost.local` (copy it back to `.env.local` to work against a local backend).

### Forecast card (the AI feature)
- Calls `GET {AI}/businesses/{businessId}/items/{inventoryId}/intelligence?target_days=7&lead_days=1` with the user's
  `Authorization: Bearer <token>` (the same JWT the backend issued). Timeout 120 s. No retries (`retry: false`), a "Try again" button.
- Response: `method` (`none|average|weekday|model`), `history_days`, `unit`, `daily_forecast[{date, quantity}]`,
  `days_left` (number or null), `unusual_use {is_unusual, percent}|null`, `suggested_purchase` (number or null).
- States: loading, data, offline (shows stale data with a note, or "needs a connection"), unavailable (+ retry),
  still learning (method none: "x days of history so far, needs at least 7"), out of stock, no use expected.
- Suggested purchase is shown to managers only, rounded up (whole for g/ml/pcs, 2 decimals for kg/L).
- AI errors (401/403/404/500...) never log the user out (unlike the backend client).

### Dates
The new backend groups report days by the **business time zone** (default `Asia/Baku`). The app therefore uses the phone's
**local** date (`isoDay`, `daysAgo` in `src/features/queries.ts`), not UTC, so records between 00:00 and 04:00 are not missed.

## 5. Backend

Spring Boot, Docker image (multi-stage, Java 21, healthcheck `/actuator/health`), PostgreSQL, JWT (1 hour by default, no refresh).
- Base path `/api/v1`. Login `POST /auth/login`, register `POST /auth/register`. Businesses, members, products, inventory, recipes,
  sales, movements, reports (`GET /reports/consumption/{inventoryId}` has `outOfStockDays`, `timeZone`).
- Inventory items have `trackedSince`. Report ranges are at most 366 days. Consumption counts SALE movements only (not waste/adjustments).
- Business `timeZone` defaults to `Asia/Baku`.
- Dev-only `POST /api/v1/dev/businesses/{id}/sample-sales` body `{days: 7..365, seed}`: manager only, needs `SAMPLE_DATA_ENABLED=true`,
  works only on a business with no sales and at least one active recipe, marks rows `sample: true`, back-dates `inventory.created_at`.
  Returns 404 when disabled, 409 if the business already has history.
- Environment variables: `JWT_SECRET` (32+ chars), `DB_URL` (JDBC), `DB_USERNAME`, `DB_PASSWORD`, `DB_POOL_SIZE`, `SERVER_PORT` (not `PORT`),
  `SWAGGER_ENABLED`, `SAMPLE_DATA_ENABLED` (default false), `SPRING_DOCKER_COMPOSE_ENABLED=false`, `JWT_EXPIRATION` (ISO duration), `SCHEDULING_ENABLED`, `JAVA_OPTS`.
- Memory: about 440 MB idle in Docker (309 MB when limited to 512 MB; no OOM).

### Run locally
```powershell
Set-Location C:\Users\Huseyn\Documents\horeca-backend
docker compose up -d          # containers horeca-app-1 and horeca-postgres-1, port 8080
```
Docker Desktop must be running (start it first). Health: `http://localhost:8080/actuator/health`.
Seed accounts for local tests live in `scripts/seed.mjs` of the app repo (read the password there; do not repeat it in chat).
Gradle fails on the PC's Java 25; run backend unit tests in an `eclipse-temurin:21-jdk` container.

## 6. AI service

FastAPI, repo `leman2307/inventory-intelligence`. **The current version (V3.1) is on branch `feature/live-inventory-intelligence`
(commit `39a2457`), not on `main`.** Run the branch.
- Endpoint: see section 4. No API key: it forwards the caller's JWT to the backend (`ERP_BASE_URL`) and reads sales history from it.
- Per business and item: model cached in memory, retrained daily. Method by history length: under 7 days `none`; 7 to 20 `average`;
  21 to 59 `weekday`; 60 or more `model`, only if it beats both baselines. Training uses sales days only, excludes out-of-stock days and today.
- Env: `ERP_BASE_URL`, `ERP_TIMEOUT` (default 90), `ENABLE_DEMO_ENDPOINTS` (default false; `/insights` and `/intelligence/demo` answer 404 on POST).
  Start command: `uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`. Health `GET /health`. Memory about 80 to 150 MB.
- Errors: 401, 403, 404, 422, 500, 502, 503, 504. Tests: 159 pytest passed in Docker.
- Open issues for the AI developer (see `docs/ai/NOTES-ai.md`): merge V3.1 into `main`; `/docs` is open without login; consumption is sales-only.

### Run locally
```powershell
docker build -t horeca-ai-review <path to a clone of the AI repo on the feature branch>
docker run -d --name horeca-ai-test -p 127.0.0.1:8000:8000 -e ERP_BASE_URL=http://host.docker.internal:8080 horeca-ai-review
```
Then set `EXPO_PUBLIC_AI_URL=http://localhost:8000` and run `adb reverse tcp:8000 tcp:8000` for the emulator.

## 7. Hosted demo (deployed 2026-12-15, all free tier)

| Piece | Host | Address |
|---|---|---|
| Backend | Render free web service `horeca-backend`, Frankfurt, Docker, repo `main` (commit `e8005ad`) | `https://horeca-backend-yr4k.onrender.com` |
| AI service | Render free web service `horeca-ai`, Frankfurt, Docker, branch `feature/live-inventory-intelligence` (`39a2457`) | `https://horeca-ai-6m2y.onrender.com` |
| Database | Neon free Postgres project `horeca-demo`, Frankfurt | (private; details only in `.env.deploy.local`) |

- The Render account and Neon project belong to the user's own sign-ins (done in the in-app browser). Services are managed in the Render dashboard.
- Backend env set on Render: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRATION=PT8H`, `SERVER_PORT=10000`,
  `SWAGGER_ENABLED=false`, `SAMPLE_DATA_ENABLED=false` (was true only while seeding), `DB_POOL_SIZE=5`,
  `SPRING_DOCKER_COMPOSE_ENABLED=false`, `JAVA_OPTS=-XX:MaxRAMPercentage=70 -XX:TieredStopAtLevel=1 -XX:+UseSerialGC`. Health path `/actuator/health`.
- AI env: `ERP_BASE_URL` (the backend address), `ERP_TIMEOUT=90`, `ENABLE_DEMO_ENDPOINTS=false`. Health path `/health`.
- Demo data (created by `scripts/seed-demo.mjs`): manager `elena@horeca.demo`, employee `maya@horeca.demo`; three businesses
  (Corner Café id 1, Old Town Bakery id 2, Seaside Grill id 3) with 7 stock items each, recipes, and 90 days of sample sales
  (about 4,200 sales). The demo password is `DEMO_PASSWORD` in `.env.deploy.local`.
- Verified: login, forecasts for 9 items through the AI service (methods mostly `model`), sample-sales tool now 404, demo-only AI routes closed,
  and the app in the Android emulator against the hosted pair (login, café list, stock list, forecast card on Coffee beans).
- **Free-tier limits and cold starts**: Render free services sleep after 15 idle minutes (first request about 50 s or more; the Java backend
  took about 2 minutes to start) and share 750 hours a month. Neon sleeps after 5 idle minutes and has 1 GB and 100 compute hours a month.
  The app's backend timeout is **15 s**, so a cold backend shows "Cannot reach the server". **Before any demo, open both health URLs for
  about 5 minutes.** Do not use Render's own Postgres (expires after 30 days).
- Re-running the seed: `scripts/seed-demo.mjs` skips cafés that exist. To add sample sales again, set `SAMPLE_DATA_ENABLED=true` on Render,
  redeploy, run the script, then set it back to false. Run (PowerShell):
  `$env:API_URL="<backend>/api/v1"; $env:DEMO_PASSWORD="<from .env.deploy.local>"; node scripts/seed-demo.mjs`.

## 8. Secrets and local-only files (all git-ignored; never print or commit)

- `.env.deploy.local`: `JWT_SECRET`, `DEMO_PASSWORD`, Neon host/database/user/password, `BACKEND_URL`, `AI_URL`.
- `.env.local` (hosted addresses) and `.env.localhost.local` (local addresses).
- Local seed accounts: `scripts/seed.mjs` (manager and employee; read the password there).

## 9. How to run the app and tests

```powershell
$env:Path += ";C:\Program Files\nodejs"; $env:CI="1"
npx.cmd expo start --clear          # dev server on port 8081
```
- **Emulator** (AVD `Medium_Phone_API_37.0`, adb at `$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe`): boot it, then
  `adb reverse tcp:8081 tcp:8081` and open `exp://localhost:8081` in Expo Go. (`exp://10.0.2.2:8081` timed out on this PC.)
  If Expo Go shows "Something went wrong", request the bundle once from the PC
  (`Invoke-WebRequest "http://localhost:8081/node_modules/expo-router/entry.bundle?platform=android&dev=true"`) and reopen.
- **Real phone**: same Wi-Fi as the PC, scan the QR code from `npx expo start`.
- Tests and checks:
  - `npx.cmd jest -w 2 --testTimeout=20000`: all unit/screen tests (last run: 25 suites, 415 tests passed). Use `-w 2` to avoid timeouts under load.
  - `npx.cmd jest -c jest.backend.config.js`: 3 tests against a real local backend (needs the backend on port 8080).
  - `npx.cmd tsc --noEmit` (exit 0) and `npx.cmd expo lint` (0 errors, 1 old warning in `src/i18n/index.ts`).
  - `npm audit --omit=dev` shows 23 moderate issues in Expo tooling (not investigated).
  - E2E journeys: `test/e2e/journeys.mjs` (emulator, local backend and local seed accounts; they do not run against the hosted demo).
- Emulator UI helper used during this work (scratchpad, may be gone): dumps the screen with `uiautomator`, taps nodes, saves screenshots.
  Do not redirect `adb exec-out screencap` through PowerShell (it corrupts the PNG); use `screencap` on the device and `adb pull`.

## 10. Not done, or worth doing next

1. Commit the uncommitted work on `ai-insights` when the user agrees (they said "not now"). Nothing pushed.
2. Time a cold start of both hosted services; try the app on a real phone.
3. Not yet checked on hosted data: Azerbaijani wording, employee view, offline mode, unusual-use warning (these are covered by Jest tests only).
4. Ask the AI developer to merge V3.1 to `main`, close `/docs`, and then switch the Render AI service to `main`.
5. Apply the local-day date fix to `master` if it will be used with the new backend.
6. Optional: keep-awake ping for the free servers; investigate the npm audit findings; a release build is not planned (Expo Go demo only).
7. Backend integration tests (Testcontainers) were never run by us.

## 11. Pointers

`docs/ai/DEPLOY.md` (deploy steps), `docs/ai/TODO-{ai,backend,app}.md` (original to-do lists), `docs/ai/NOTES-ai.md` and
`NOTES-backend.md` (review notes for the teammates), `docs/PLAN-APP.md`, `docs/design/`, `README.md`.
Full earlier conversation transcript: `C:\Users\Huseyn\.claude\projects\C--Users-Huseyn-Documents-horeca-mobile\4c70b2ba-3325-42bb-a437-abe963fc8d73.jsonl`.
