# HoReCa mobile app: a plain explanation

Written for a reader who knows software but not Android or mobile development.
The app is the phone part of a three-part platform for restaurants and coffee shops (stock, recipes, sales, reports, AI forecasts).

## 1. The one thing to know first

**This is an Android app, but it is not written in Kotlin or Java.**
It is written in **TypeScript** with **React Native** and **Expo**. One code base produces an Android app (and could produce an
iPhone app) without writing the native code twice. React Native draws real native buttons, lists and text fields, not a web page in a box.

How the code becomes something you can install on a phone:

```
TypeScript code  ->  JavaScript bundle  ->  packed with a native Android shell  ->  .apk file
                                              (Expo / Gradle, built by Expo's cloud service, EAS)
```

- **During development** we run it inside **Expo Go**, a ready-made Android app that loads our code over Wi-Fi. No installation step, changes appear in seconds.
- **For handing out** we build an **APK** (the Android installer file) with Expo's cloud build service (EAS). The APK talks to the online servers.

## 2. Language and main technologies

| Topic | What we used | Why, in one line |
|---|---|---|
| Language | **TypeScript** (JavaScript plus types) | The compiler catches mistakes (wrong field names, missing cases) before the app runs. |
| Framework | **React Native 0.88**, **React 19** | The standard way to build native apps from one code base. |
| Toolkit | **Expo SDK 58** | Handles builds, fonts, secure storage, splash screen; no Android Studio code needed. |
| Screens and navigation | **Expo Router** | Each file in `src/app/` is a screen; folders become tab bars and groups. |
| Server data | **TanStack Query** | Fetching, caching, refreshing and error states for data that lives on the server. |
| App state | **Zustand** | Small stores for the login session, the shopping cart and user preferences. |
| Forms and checks | **react-hook-form** + **zod** | Forms with rules (for example, quantity must be a positive number). |
| Languages | **i18next** | English and Azerbaijani text files; the user can switch. Currency AZN. |
| Secure storage | **expo-secure-store** | The login token is kept in the phone's encrypted storage (Android Keystore). |
| Live updates | **Server-Sent Events** (a standard web stream) | New alerts appear while the app is open, with no refresh. |
| Drawing | **react-native-svg** | Icons and the bar charts. |
| Design | Figma / Stitch designs, fonts Fraunces and Nunito Sans | 61 designed screens in light and dark. We built them as written. |
| Compiler | **React Compiler** | Automatically avoids unnecessary re-drawing of screens. |

No styling library: components are our own, built on React Native's `StyleSheet`, with light and dark colour themes.

## 3. Architecture

### 3.1 The whole platform

```
   Phone (this app)
      |             \
      | everything     \ forecast request
      | else            \  (same login token)
      v                  v
   Backend  <---------  AI service
   (Java, Spring Boot)   (Python, FastAPI)
      |   reads sales history for the forecast
      v
   PostgreSQL database
```

- **Backend** (teammate): Java 21, Spring Boot 3.5, PostgreSQL, JWT login, REST over JSON. It is the single source of truth. The app never keeps the real data.
- **AI service** (teammate): Python 3, FastAPI, scikit-learn. Answers "how long will this ingredient last and what should we buy?".
- **App** (our part): shows everything and sends the user's actions to the backend.

### 3.2 Inside the app: layers

```
 Screens          src/app/        what the user sees; thin, mostly layout
    |
 Features         src/features/   hooks that fetch and change data (queries.ts), shared pieces (sheets, forms)
    |
 UI + theme       src/ui, src/theme   own components (Button, Txt, cards), light/dark colours
    |
 API              src/api/        one HTTP client; error mapping; AI client
    |
 Stores           src/store/      session (token, user, business), cart, preferences
    |
 Helpers          src/lib/        units (g/kg/ml/L/pcs), money, number parsing, permissions
```

Rules that keep it tidy:
- Screens do not call the network directly; they use hooks from `features/queries.ts`.
- All HTTP goes through one function (`api()` in `src/api/client.ts`), so token, timeout and error handling exist in one place.
- All role rules are one function, `canDo(role, action)` in `src/lib/permissions.ts`. A new action is manager-only until someone grants it to employees.
- Every cached query is keyed by the business id, so switching business can never show another business's data.

### 3.3 Where data lives

| Kind of data | Where | Example |
|---|---|---|
| Real business data | Backend database | stock, sales, recipes |
| Copy of it while the app runs | TanStack Query cache (memory) | the stock list on screen |
| Login token | Encrypted secure storage | the JWT |
| Who is logged in, current business | Zustand store + local storage | "Elena, Corner Café" |
| Unsent order | Zustand cart store (memory) | 1 latte, 1 croissant |
| Language and theme | Local storage | Azerbaijani, dark |

## 4. How the app talks to the backend

1. **Log in.** The app sends email and password to `POST /auth/login`. The backend returns a **JWT** (a signed, time-limited token) and the user.
2. **Store the token** in secure storage, not in plain files.
3. **Every later request** carries `Authorization: Bearer <token>`. The backend checks who the user is, which businesses they belong to, and their role.
4. **Errors become clear messages.** The client maps backend answers to a few kinds (offline, no connection, wrong password, session expired, forbidden, invalid input, not enough stock) and shows friendly text.
5. **Expired session.** If the backend answers 401 the app asks the user to log in again, but **keeps the user, the business and the cart**, so no work is lost.
6. **Timeouts.** A request is cancelled after 15 seconds and shows "Cannot reach the server".

Deliberate safety rules (important for a stock and sales system):
- **Sales and stock changes are never retried automatically.** A repeated request could record a sale twice. Only reads are retried.
- **No changes are queued while offline.** The app says it is offline and refuses, so nobody is unsure whether a sale was saved.
- **Not enough stock is handled.** If a sale needs more ingredient than exists, the backend answers 409 and the app lists the shortages. The Sell screen also greys out items whose ingredients are out.
- **Roles.** Managers see revenue, purchase advice and settings; employees can sell, add stock and log waste. The role is re-checked if the backend ever refuses an action (someone may have changed it).
- **Live alerts.** The app opens a stream to `/businesses/{id}/notifications/stream`. When the backend raises a low-stock alert, the app refreshes its data. It reconnects after a drop and when the app returns to the foreground. (The backend has no push notifications, so alerts arrive only while the app is open.)
- **Offline notice.** A banner appears on every screen when there is no connection, and data already loaded stays visible.

## 5. How the AI service is connected

The AI part is **separate from the backend** and the app asks it directly.

```
 App  --1--> Backend      login, get token
 App  --2--> AI service   GET /businesses/{id}/items/{itemId}/intelligence   (Authorization: same token)
 AI   --3--> Backend      reads that item's sales history, forwarding the same token
 AI   --4--> App          forecast
```

- **No second login, no API key.** The AI service forwards the user's own token to the backend. It can therefore only see businesses that user may see.
- **What comes back:** how many days the stock will last, a suggested purchase amount, a 7-day expected-use chart, an "unusual use" flag, and which method was used.
- **It never pretends to know more than it does.** It chooses by history length: under 7 days "still learning"; 7 to 20 days a simple average; 21 to 59 days an average by weekday; 60 days or more a trained model, used only if it beats the two simple methods. Out-of-stock days and the unfinished current day are left out of training.
- **Per business.** Each business gets its own model, refreshed daily. A bakery and a coffee shop get different answers.
- **Isolation of failures.** The forecast card handles its own loading, offline, error and retry states. If the AI is slow or down, the rest of the app is unaffected and the user is **never logged out** because of an AI error.
- **Manager-only advice.** The suggested purchase is shown to managers only (employees still see the forecast).
- **Optional.** The AI address is a setting. If it is empty the app simply has no forecast card.

Settings (`.env`, or baked into the build): `EXPO_PUBLIC_API_URL` (backend) and `EXPO_PUBLIC_AI_URL` (AI service). Release builds refuse to start with a wrong address (must be `https://`).

## 6. Methodology

- **Test-first development (TDD).** For each feature: list the test cases in plain language, get them approved, write the tests, watch them fail, then write the code. Most commits in the history say "test-first".
- **Design first.** The screens were designed in Figma before coding; the app follows them in light and dark mode.
- **Plan, then approve.** Larger work started as a written plan (`docs/PLAN-APP.md`), reviewed before any code.
- **Small, ordered increments.** Core loop first (log in, sell, stock, alerts), then setup screens (products, recipes, suppliers, team), then reports, then polish and release, then the AI feature.
- **Branches.** The AI feature was built on its own branch (`ai-insights`) so the working version without AI (`master`) stays untouched.
- **Team contract.** We wrote written to-do lists and review notes for the backend and AI teammates (`docs/ai/`) instead of editing their code.
- **Real-system checks.** Besides automated tests, we ran the app on an Android emulator against the real backend and the real AI service, and against the online servers.
- **Quality gates.** Type check (`tsc`) and linting (`expo lint`) must pass before work is called done.

## 7. Tests

| Type | What it checks | Tools | Where |
|---|---|---|---|
| **Unit tests** | Small pure logic: unit conversion, money format, number parsing, role rules | Jest | `src/lib/__tests__` |
| **API client and store tests** | Error mapping, timeouts, no retry of changes, session expiry, token storage | Jest | `src/api/__tests__`, `src/store/__tests__` |
| **Screen tests** | A whole screen rendered and used like a person would: tap, type, read text (about 20 screens: login, sell, stock, menu, reports, team, forecast card and more) | Jest + React Native Testing Library, with a fake server | `src/__tests__` |
| **Backend integration tests** | The app's client against the **real** backend | Jest | `test/backend` (needs the backend running) |
| **End-to-end journeys** | The real app on an Android emulator driven by script: register, sell, check stock, alerts, employee permissions | Node test runner + adb | `test/e2e/journeys.mjs` |
| **Static checks** | Types and code style | TypeScript, ESLint | `npm run typecheck`, `npm run lint` |
| **Manual checks** | Running on the emulator against the online servers, screenshots compared with designs | Android emulator | |

**Result on 2026-12-16: 25 test suites and 415 automated tests, all passing, in about 35 seconds** (the app code in `src` is about 4,700 lines of TypeScript, not counting tests). Type check and lint are clean (0 errors, 1 old harmless warning). Plus 3 tests against the real backend and 3 end-to-end journeys. The AI service has its own 159 tests, and the backend has its own unit and Testcontainers tests (the teammates' part).
The screen tests are built with the React Compiler on, the same way the real app is, so they catch crashes a phone would.

## 8. Quality and safety details a reviewer may ask about

- **Accessibility:** large tap targets, readable with larger text sizes (count badges grow), screen-reader labels, live-region offline notice.
- **Crash recovery:** a crashed screen shows a "Try again" page instead of closing the app.
- **Privacy:** cached data is cleared at log out; a different user on the same phone starts clean; the cart never follows a user to another business.
- **Passwords:** the app never stores them; the backend stores them hashed. Only the token is kept, in encrypted storage.
- **Time zones:** report days follow the business's time zone (Baku by default), and the app uses the phone's local date to match.
- **Known limits:** no push notifications (backend), no password reset (backend), the app is a demo build (free hosting sleeps after 15 idle minutes, so the first request after a pause can take up to about 2 minutes).

## 9. Build, delivery and where it runs

| Piece | How |
|---|---|
| Run during development | `npx expo start`, open in Expo Go (emulator or a real phone on the same Wi-Fi) |
| Android installer (APK) | Built in the cloud with **EAS Build**, profile `apk`, with the server addresses set at build time |
| Backend | Docker container on Render (free tier), repository from the backend teammate |
| AI service | Docker container on Render (free tier), repository from the AI teammate |
| Database | Neon PostgreSQL (free tier) |
| Demo data | Script `scripts/seed-demo.mjs`: 3 businesses, 7 ingredients each, recipes, 90 days of sample sales |
| Demo preparation | Script `scripts/demo-prep.ps1`: wakes both servers, starts the emulator and the app |

## 10. Folder map

```
src/app/         screens (Expo Router): (auth) login/register, (onboarding) choose business, (app)/(tabs) Home, Sell, Stock, Menu, More
src/features/    data hooks and shared feature parts (queries.ts, Insights.tsx = the forecast card, useLiveAlerts.ts)
src/ui/          own components;  src/theme/ light and dark colours
src/api/         HTTP client, AI client, query settings, types of backend data
src/store/       session, cart, preferences (Zustand)
src/lib/         units, money, number parsing, permissions
src/i18n/        en.json, az.json
test/            fakes for tests, backend tests, end-to-end journeys
scripts/         seed and demo scripts
docs/            plan, design references, deployment and hand-off notes, screenshots, brand
```

## 11. Short answers for likely questions

- **Is it a real Android app?** Yes: it is installed as an APK and runs natively. It is built with React Native instead of Kotlin so the same code can also serve iPhone.
- **Why not Kotlin or Java?** One code base, faster development for a student team, and TypeScript's type checking. The result is still a native app.
- **Where is the data?** On the backend's PostgreSQL database. The phone only shows and edits it.
- **How is it secure?** Login with a signed time-limited token, kept in encrypted storage; the backend checks business membership and role on every request; managers and employees see different things.
- **How do backend and AI work together?** The app logs in at the backend, then sends the same token to the AI service, which uses it to read the sales history from the backend. No extra keys.
- **What happens if the AI is down?** The forecast card shows a message and a retry button; everything else keeps working.
- **What if the internet drops?** A banner appears, loaded data stays visible, and changes are refused rather than half-saved.
- **How do we know it works?** Automated tests at several levels, end-to-end runs on an emulator, and manual checks against the live servers.
