# Deploying the demo on free hosts

Backend and AI service on Render, database on Neon. Secrets live in `.env.deploy.local` (not in git); this file only
names them. Both repositories are public, so Render can build them from their address without linking GitHub.

## 1. Neon (database)

1. Sign up at neon.com and create a project. Pick the region closest to Render's (Frankfurt, if offered).
2. Open the project's connection details and copy host, database, user and password into the `NEON_` lines of
   `.env.deploy.local`. (Use the direct host, not the one with `-pooler` in its name.)

## 2. Render: backend

New, Web Service, Public Git Repository: `https://github.com/fidan-ali/smart-inventory-management-system`

| Setting | Value |
|---|---|
| Branch | `main` |
| Language | Docker |
| Instance type | Free |
| Health check path | `/actuator/health` |

Environment variables:

| Name | Value |
|---|---|
| `DB_URL` | `jdbc:postgresql://<NEON_HOST>/<NEON_DATABASE>?sslmode=require` |
| `DB_USERNAME` | `<NEON_USER>` |
| `DB_PASSWORD` | `<NEON_PASSWORD>` |
| `JWT_SECRET` | from `.env.deploy.local` |
| `JWT_EXPIRATION` | `PT8H` (a whole demo session without logging in again) |
| `SERVER_PORT` | `10000` |
| `SWAGGER_ENABLED` | `false` |
| `SAMPLE_DATA_ENABLED` | `true` (only until step 4) |
| `DB_POOL_SIZE` | `5` |
| `JAVA_OPTS` | `-XX:MaxRAMPercentage=70 -XX:TieredStopAtLevel=1 -XX:+UseSerialGC` |

When it is live, put its address in `BACKEND_URL`. The first start can take several minutes on the free plan.

## 3. Render: AI service

New, Web Service, Public Git Repository: `https://github.com/leman2307/inventory-intelligence`

| Setting | Value |
|---|---|
| Branch | `feature/live-inventory-intelligence` (change to `main` once the AI developer has merged it) |
| Language | Docker |
| Instance type | Free |
| Health check path | `/health` |

| Name | Value |
|---|---|
| `ERP_BASE_URL` | the backend's address, no trailing slash |
| `ERP_TIMEOUT` | `90` |
| `ENABLE_DEMO_ENDPOINTS` | `false` |

Put its address in `AI_URL`.

## 4. Fill the demo data (once)

With the backend awake:

```powershell
$env:API_URL="<BACKEND_URL>/api/v1"; $env:DEMO_PASSWORD="<from .env.deploy.local>"; node scripts/seed-demo.mjs
```

It creates the accounts `elena@horeca.demo` (manager) and `maya@horeca.demo` (employee) and three cafés with 90 days
of sample sales. Then set `SAMPLE_DATA_ENABLED` to `false` on Render and let it redeploy.

## 5. The app

In `.env.local` (the file is ignored by git):

```
EXPO_PUBLIC_API_URL=<BACKEND_URL>/api/v1
EXPO_PUBLIC_AI_URL=<AI_URL>
```

Run `npx expo start --clear`, open it in Expo Go. A phone needs no `adb reverse`.

## Before each presentation

1. Five minutes ahead, open `<BACKEND_URL>/actuator/health` and `<AI_URL>/health` in a browser until both answer.
2. Log in once and open a stock item, so the first forecast (which trains a model) is already done.
3. Neon also sleeps after 5 idle minutes; the first request after that is slow.

## Limits to know

- Render free services sleep after 15 idle minutes and share 750 hours a month.
- A Neon free project has 1 GB and 100 compute hours a month.
- Nothing here is secure for real customers: demo data only.
