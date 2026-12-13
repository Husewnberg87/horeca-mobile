# HoReCa mobile

Inventory and sales app for cafés and restaurants (Expo + React Native). The backend is the separate
`smart-inventory-management-system` repository, cloned next to this one as `../horeca-backend`.

## Run it on the Android emulator

1. Start Docker Desktop, then in `../horeca-backend`: `docker compose up --build -d`
2. Start an emulator from Android Studio (Device Manager).
3. In this folder: `npm install`, then `node scripts/seed.mjs` (first time only), then `npm run android`.

The emulator reaches the backend at `http://10.0.2.2:8080`. To use another address, set `EXPO_PUBLIC_API_URL`
(including `/api/v1`).

On an Android 17 emulator, Expo Go cannot reach that address without the local network permission, and the app says
"Cannot reach the server". Forward the port instead (again after each emulator restart):

1. `adb reverse tcp:8080 tcp:8080`
2. Put `EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1` in `.env.local`, then restart with `npx expo start --clear`.

## Checks

`npm run typecheck`, `npm run lint`, `npm test`

`npm run test:backend` talks to the real backend (start it first). It leaves test accounts and data in your local database.

## End-to-end tests

They drive the app on an emulator against the real backend. With both running, the demo accounts created
(`node scripts/seed.mjs`) and `npx expo start` in another terminal:

```powershell
$env:E2E_EXPO_GO="1"; node --test --test-concurrency=1 test/e2e/journeys.mjs
```

They keep their data in a business called "Test run".

## Layout

| Path | Contents |
|---|---|
| `src/app` | Screens (Expo Router) |
| `src/features` | Data hooks and shared feature parts |
| `src/ui`, `src/theme` | Components and light / dark colours |
| `src/api`, `src/store`, `src/lib` | API client, app state, units / money / permissions |
| `src/i18n` | English and Azerbaijani text |
| `docs` | App plan and design references |
