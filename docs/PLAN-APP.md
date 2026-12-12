# HoReCa mobile app: React Native build plan

## Context
The design is finished in Figma ("HoReCa", page "Stitch": 61 screens in light and dark, plus employee variants) and the Spring Boot backend is nearly ready. This plan turns them into a working app.

**Your decisions**
| Topic | Decision |
|---|---|
| Testing | Android emulator on this PC |
| Backend | Runs on this PC (Docker) |
| First version | Core loop first |
| Languages | English + Azerbaijani, currency AZN |
| Code | New repo in `Documents\horeca-mobile` |
| Revenue | Revenue reports hidden from employees |

## Stack
- Expo (latest SDK) + TypeScript, run in **Expo Go**, so no native builds are needed for the first version
- Expo Router (auth, onboarding and tab groups)
- TanStack Query for server data; Zustand for current business, cart and session
- openapi-typescript + openapi-fetch: API types generated from `/v3/api-docs`
- react-hook-form + zod; i18next; expo-secure-store for the token
- Own themed components on React Native `StyleSheet` (no styling library)
- react-native-svg for icons and simple bar charts; Fraunces and Nunito Sans fonts
- react-native-sse for live alerts
- Jest + React Native Testing Library; Maestro later

## Step 0: set up the PC
Each install downloads from its official source through `winget`. You approve the Windows admin prompts and accept the licence terms yourself.

1. Check that virtualization and WSL2 are available (read-only check first).
2. Install **Git**, **Docker Desktop** and **Android Studio** (about 15 GB together; 162 GB is free). A restart is likely.
3. Create one emulator (a recent Pixel image).
4. Clone the backend next to the app and run `docker compose up --build`. No JDK is needed, because Docker builds it. Check `http://localhost:8080/actuator/health`.

The PC has 16 GB RAM. If Docker plus the emulator is slow, I cap Docker's memory.

## Step 1: foundation
- Create `Documents\horeca-mobile` and move this session there.
- Copy the design references into `docs/design/` (`PLAN.md`, Stitch HTML, screenshots, icons). The current session folder is deleted with the session.
- Folder layout:
  ```
  app/            (auth)  (onboarding)  (app)/(tabs): home sell stock menu more
  src/api/        generated types, client (token, 401 → session expired, error mapping)
  src/features/   auth business sales inventory alerts …
  src/ui/         components matching the Figma screens
  src/theme/      light + espresso dark tokens
  src/lib/        units, money, quantity input, dates, permissions
  src/i18n/       en.json  az.json
  ```
- Theme tokens from the approved palette; theme setting Light / Dark / System.
- `scripts/seed.mjs`: creates the "Corner Café" demo data through the local API, with a manager and an employee test account.

## Step 2: core loop (first version)
1. Welcome, Log in, Create account, Choose or Create business
2. Home, manager and employee versions
3. Sell grid → cart → sale recorded, and the shortage screen for `409 INSUFFICIENT_STOCK`
4. Stock list, item detail, history, Stock in, Log waste
5. Alerts list, unread badge, live updates while the app is open
6. More, Profile (language, theme, switch business, log out)
7. Loading, empty, offline, error, no access and session expired states

**Rules the code follows**
- Sales and stock changes are never retried automatically, so nothing is recorded twice.
- The token lasts 1 hour with no refresh. On expiry the app asks for login again and keeps the cart.
- Manager-only actions are hidden for employees, using one `canDo(role, action)` function.
- Quantity fields accept a comma or a dot and send the API's format. Only compatible units are offered.

## After your review of the first version
- **Setup screens:** products, recipes, start tracking, minimums, adjustments, suppliers, team, business settings, setup checklist.
- **Reports:** all report screens and sales history.
- **Release:** Maestro tests, app icon, cloud builds and store testing (needs your own developer accounts).
- **AI:** added when the backend offers it.

## Known limits from the backend
- No push notifications: alerts arrive only while the app is open.
- No password reset.
- Reports use UTC days, so "today" starts at 04:00 in Baku.
- Hiding revenue from employees is done in the app only; the API still returns it.
- Azerbaijani text will be my translation; a native speaker should proofread it.

## Verification
- `tsc`, lint and Jest on units, money, quantity parsing, permissions and error mapping.
- Run on the emulator against the local backend (`http://10.0.2.2:8080`) after each screen group, comparing screenshots with the Figma frames in light and dark.
- End-to-end script: register → create business → seed → sell 2 lattes → check stock deducted → low-stock alert appears → stock in → status restored; repeat the permission checks as employee.

## Done when
The end-to-end script passes on the emulator in both languages and both themes, and the work is committed to the new Git repo. Nothing is pushed to GitHub unless you ask.
