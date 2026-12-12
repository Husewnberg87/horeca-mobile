# HoReCa Inventory: Mobile App Plan (Design → Figma → React Native)

Sources: the backend repo (`fidan-ali/smart-inventory-management-system`, `main`), `docs/api-documentation.md`, the DTOs in `src/main/java/**/dto`, and the Notion BRD v1.0 (Baseline, MVP implemented).

---

## 0. What the app has to work with (backend summary)

- **Stack:** Spring Boot REST API at `/api/v1`, stateless JWT (1h access token, **no refresh token**), OpenAPI at `/v3/api-docs`.
- **Tenancy:** a user belongs to 1..n **businesses** with role `MANAGER` or `EMPLOYEE`. Every call after login is scoped to `/businesses/{b}/…`.
- **Modules:** Auth/Users · Businesses & Members · Products · Inventory (+ immutable stock ledger) · Recipes (sellable items) · Sales (atomic ingredient deduction) · Notifications (in-app + SSE stream) · Suppliers · Reports.
- **Core loop:** *Record sale → ingredients deducted → status changes (IN_STOCK / LOW_STOCK / OUT_OF_STOCK) → one alert per episode → manager restocks (PURCHASE) → STOCK_RESTORED.*
- **Units:** g, kg, ml, L, pcs. Mass, volume and count are never mixed. Precision is 4 decimals, and the API rejects values that need more instead of rounding them.
- **Errors the UI must design for:** `409 INSUFFICIENT_STOCK` (with a `details[]` list of every shortage), 409 duplicate name / protected delete, `422` (incompatible units, last manager, empty recipe), `400` with field `violations[]`, 401 expired token, 403 role too low.

### Role matrix (drives what each user sees)
| Capability | Manager | Employee |
|---|---|---|
| View everything (stock, recipes, sales, suppliers, reports, alerts) | ✓ | ✓ |
| Record sales | ✓ | ✓ |
| Stock-in PURCHASE / RETURN, stock-out WASTE | ✓ | ✓ |
| MANUAL_ADJUSTMENT, thresholds | ✓ | — |
| Create/edit products, recipes, suppliers | ✓ | — |
| Business settings, members, roles | ✓ | — |

---

## 1. Product framing for the mobile app

Two primary personas, two different jobs:

1. **Employee (barista / cook / cashier), during service.** Needs fast sale entry and quick stock-in or waste entry, and nothing else should get in the way. The app is used one-handed, sometimes with wet hands, in a busy and bright room. So the design needs **large tap targets, few steps and high contrast**.
2. **Manager / owner, away from the venue and at the start or end of the day.** Wants to see what is low, what to reorder, how sales went today and who changed what. The app is used for glanceable dashboards, alerts and setup work (products, recipes, team).

Design principle: **"Sell in 3 taps, restock in 4, know what's low in 1."**

---

## 2. Information architecture

### Navigation
```
Auth stack ── Welcome · Login · Register
          └─ Business picker / Create business (if 0 or >1 businesses)

Main (bottom tabs)
 ├─ Home        dashboard (role-aware)
 ├─ Sell        quick-sale POS (cart)              ← primary CTA, centre tab
 ├─ Stock       inventory list → item detail → movements
 ├─ Menu        recipes (sellable items) → recipe detail/editor
 └─ More        Reports · Suppliers · Products catalogue · Team · Business · Profile
Global: alerts bell (unread badge) in header · business switcher in header · AI entry (reserved, hidden by flag)
```
Employees get the same tabs, but the edit and create affordances are hidden. They are hidden rather than shown disabled, which keeps the UI clean. Manager-only items under **More** are also hidden for employees.

### Screen inventory → API mapping
| # | Screen | Key content / actions | Endpoints |
|---|---|---|---|
| A1 | Welcome / onboarding carousel | Value proposition, Login / Register | — |
| A2 | Login | email, password, errors (401) | `POST /auth/login` |
| A3 | Register | full name, email, password (8–72) | `POST /auth/register` |
| A4 | Business picker | list with role chip, "Create business" | `GET /businesses` |
| A5 | Create business | name, description | `POST /businesses` |
| A6 | First-run setup checklist (manager) | Add products → track stock → create recipes → invite team → first sale | derived from list counts |
| H1 | Home – Manager | KPI tiles (in / low / out of stock), today's sales & revenue, low-stock list preview, recent alerts, quick actions, *AI insight slot* | `reports/inventory-overview`, `reports/sales-summary`, `inventory/low-stock`, `notifications?unreadOnly` |
| H2 | Home – Employee | Big "New sale" + "Stock in" + "Log waste", low-stock list, my recent sales | same, narrower |
| S1 | Sell – menu grid | recipe tiles (search, active only), tap = +1, long-press = qty, items whose ingredients are out are flagged | `GET /recipes?activeOnly=true`, `reports/out-of-stock` |
| S2 | Cart sheet | lines (1–1000 qty, ≤50 lines), note, total, "Charge / Record" | — |
| S3 | Sale result | success: total + ingredient deductions + any new alerts; failure 409: shortage list per ingredient with "Stock in" shortcut | `POST /sales` |
| S4 | Sales history | date-range filter, list, totals | `GET /sales?from&to` |
| S5 | Sale detail | lines, unit prices, deductions, sold by | `GET /sales/{id}` |
| I1 | Stock list | search, filter by status (All/Low/Out) and category, status pill, qty + unit, progress vs threshold | `GET /inventory`, `/inventory/low-stock` |
| I2 | Stock item detail | current qty, threshold, status, mini consumption chart, suppliers, movement history | `/inventory/{id}`, `/movements`, `reports/consumption/{id}`, `products/{pid}/suppliers` |
| I3 | Stock-in sheet | qty + unit picker (only compatible units), type PURCHASE/RETURN (/MANUAL_ADJ for manager), note | `POST /inventory/{id}/stock-in` |
| I4 | Stock-out sheet | WASTE (/MANUAL_ADJ for manager), "would go negative" guard | `POST /inventory/{id}/stock-out` |
| I5 | Edit threshold (M) | numeric + unit | `PUT /inventory/{id}/threshold` |
| I6 | Start tracking (M) | pick product, initial qty, threshold, unit | `POST /inventory` |
| P1 | Products catalogue (M edit) | list, search, category filter | `GET /products?search&category` |
| P2 | Product form | name, description, category, base unit (locked once stocked) | `POST/PUT/DELETE /products/{id}` |
| R1 | Recipe list | name, price, ingredient count, active/archived toggle | `GET /recipes` |
| R2 | Recipe detail / editor (M) | name, price, description, ingredient rows (inventory item + qty + unit), active toggle; delete → "archived" feedback | `POST/PUT/DELETE /recipes…`, `/ingredients…` |
| N1 | Alerts inbox | grouped by day, type icon (Low / Out / Restored), unread state, mark read / all read, tap → stock item | `/notifications`, `/unread-count`, `PATCH …/read`, `POST read-all`, SSE `/stream` |
| RP1 | Reports hub | cards for each report | — |
| RP2 | Sales summary | date range, count, items, revenue, daily chart | `reports/sales-summary` |
| RP3 | Most consumed | top N ingredients, range | `reports/most-consumed` |
| RP4 | Consumption per product | daily series chart | `reports/consumption/{id}` |
| RP5 | Stock movements ledger | type filter, range, paged audit list | `reports/stock-movements` |
| RP6 | Out-of-stock / Low-stock lists | | `reports/out-of-stock`, `inventory/low-stock` |
| SP1 | Suppliers list / detail / form (M) | contact (call/email deep links), linked products, link/unlink | `/suppliers…`, `/suppliers/{id}/products/{pid}` |
| T1 | Team (M edit) | members, roles, add by email, change role, remove (last-manager guard 422) | `/members…` |
| B1 | Business settings (M) | name, description | `PUT /businesses/{b}` |
| U1 | Profile / app settings | name, email, language, theme, logout, switch business | `GET /users/me` |
| X* | System states | empty, loading skeleton, offline, error, 403, session expired | — |

About 35 unique screens plus bottom sheets and states.

### Reserved AI surfaces (design now, ship behind a feature flag)
The AI isn't ready yet, so the design reserves its slots now. That way it can plug in later without a redesign:
- **Home "Insight" card**, e.g. "Milk will run out in ~2 days at the current rate."
- **Smart reorder** on the low-stock list and alerts, e.g. "Suggested: order 5 L from Supplier X."
- **Assistant entry**: a header icon or FAB that opens a chat sheet ("How much did we waste this week?").
- **Anomaly badge** on movements (stock drift, unusual waste).

We design one reusable `AIInsightCard` and an `AssistantSheet` pattern. Each gets loading, streaming, error and empty states.

---

## 3. Design phase (Figma), executed once connectors are enabled

### 3.1 Decisions to lock first (I'll propose; you choose)
1. **Visual direction.** I'll produce **3 moodboard / style-tile options** as small Figma frames:
   - *Warm Café*: warm neutrals, espresso/cream palette, rounded, friendly.
   - *Clean Ops*: neutral white/graphite with one strong accent (e.g. green), dense and data-forward.
   - *Dark Kitchen*: dark-first, high contrast, built for dim bars and kitchens.
2. **Brand assets**: name, logo and colours, if any already exist.
3. **Languages and currency**: the API has **no currency field**, so the app must assume one. RTL is not needed unless you say so.
4. **Platforms**: iOS + Android phones first, with tablet (POS-on-iPad) as a stretch layout.
5. **Light/dark**: recommend both, with tokens built for it from day one.

### 3.2 Figma file structure
```
📄 00 Cover & Changelog
📄 01 Foundations     – colour tokens (light/dark), type scale, spacing (4pt), radii, elevation, icons, motion
📄 02 Components      – variants + states (see list)
📄 03 Patterns        – forms, lists, sheets, empty/error/loading, role-gated UI, AI card/sheet
📄 04 Flows           – FigJam-style user flows: onboarding, sale, restock, alert→restock, recipe creation
📄 05 Screens – Auth & Onboarding
📄 06 Screens – Home (Manager / Employee)
📄 07 Screens – Sell & Sales
📄 08 Screens – Stock
📄 09 Screens – Menu / Recipes / Products
📄 10 Screens – Alerts
📄 11 Screens – Reports
📄 12 Screens – Suppliers / Team / Settings
📄 13 Prototype       – clickable happy paths
📄 14 Dev handoff     – token export, spacing redlines, Code Connect mapping
```
Frames are 390×844 (iPhone 15 base), checked at 360×800 for small Android.

### 3.3 Component library (built as Figma variables and components, named to match the RN code)
Button (primary/secondary/ghost/destructive × sizes × states) · IconButton · TextField / NumberField with **UnitPicker** · Select · SearchBar · SegmentedControl · Chip/FilterChip · **StatusPill** (In/Low/Out) · **StockLevelBar** (qty vs threshold) · ListItem (inventory / recipe / sale / movement / member variants) · Card · **KPITile** · Chart wrappers (bar, line, sparkline) · **RecipeTile** (sell grid, with "unavailable" state) · **CartLine** + qty stepper · BottomSheet · Modal / ConfirmDialog · Toast / Snackbar · Banner (offline, session) · EmptyState · Skeleton · Avatar · RoleBadge · TabBar + header with **BusinessSwitcher** and **AlertBell** · DateRangePicker · **AIInsightCard** · **AssistantSheet**.

### 3.4 Design steps (the order I'll work in Figma)
1. Style tiles (3 options), then you pick one.
2. Foundations: variables / tokens for colour, type, spacing, radius, light + dark.
3. Core components, with every state.
4. User flows for the 5 key journeys.
5. Hero screens first: Home (Manager), Sell grid + cart + 409 shortage, Stock list + item detail, Alerts. Review gate with you.
6. The remaining screens, then empty, error and loading states.
7. Clickable prototype of the sale and restock flows.
8. Handoff: token JSON export, Code Connect mappings to RN components.

### 3.5 Design quality bar
- WCAG AA contrast, 44×44pt minimum targets (56pt for Sell tiles), Dynamic Type up to XL.
- Status is never shown by colour alone: icon + label + colour.
- Every list has empty, loading, error and permission states.
- Numbers always show their unit, and the UI never offers incompatible units.

---

## 4. React Native build plan (after design sign-off)

### 4.1 Stack (recommended)
| Concern | Choice | Why |
|---|---|---|
| Framework | **Expo (latest SDK) + TypeScript**, dev builds | OTA updates, EAS Build/Submit, easy CI |
| Navigation | **Expo Router** (file-based) | Auth / tab / stack groups map 1:1 to the IA |
| API types | **openapi-typescript** (+ `openapi-fetch`) generated from `/v3/api-docs` | Backend contract stays in sync, no hand-written DTOs |
| Server state | **TanStack Query** | Caching, pagination (`useInfiniteQuery`), invalidation after sales/stock changes |
| Client state | **Zustand** | Current business, cart, auth session |
| Forms | react-hook-form + zod | Mirrors backend validation (lengths, ranges) |
| Styling | Design tokens → **Unistyles** or **Tamagui/NativeWind** (pick at handoff) | Light/dark themes from Figma variables |
| Lists | FlashList | Long inventory / movement lists |
| Charts | Victory Native (Skia) or react-native-gifted-charts | Sales and consumption series |
| Realtime | `react-native-sse` (supports the `Authorization` header) on foreground; refetch unread count on resume | The API uses SSE with a Bearer token |
| Secure storage | expo-secure-store (JWT) | |
| i18n | i18next + Intl number/date formatting | Units and currency |
| Quality | ESLint, Prettier, Jest + RNTL, Maestro E2E, Sentry | |

### 4.2 App structure
```
app/
  (auth)/ welcome, login, register
  (onboarding)/ business-picker, create-business, setup-checklist
  (app)/(tabs)/ home, sell, stock, menu, more
  (app)/stock/[id], stock/[id]/movements, sales/[id], recipes/[id], suppliers/[id], reports/*, team, settings
src/
  api/        generated schema.d.ts, client (auth header, 401 → logout, error normaliser)
  features/   auth, business, inventory, sales, recipes, notifications, suppliers, reports, ai
  ui/         design-system components (1:1 with Figma)
  theme/      tokens generated from Figma variables
  lib/        units (mirror of backend UnitConverter), money, dates (UTC ↔ local), permissions (canDo(role, action))
```

### 4.3 Milestones
1. **M0 Foundation**: Expo project, tokens/theme, UI kit core, API client + codegen, auth + secure session, business picker, role guard.
2. **M1 Core loop**: Sell grid → cart → sale result (incl. 409 shortage UX), Stock list/detail, stock-in/out sheets, alerts inbox + SSE + badge.
3. **M2 Manager setup**: products, start tracking, thresholds, recipes and ingredients editor, team, business settings, setup checklist.
4. **M3 Insights**: Home dashboards, reports (sales summary, most consumed, consumption, ledger, out-of-stock), suppliers.
5. **M4 Polish & release**: empty/error/offline states, accessibility, i18n, Sentry, Maestro E2E on the core loop, EAS builds → TestFlight / Play internal testing.
6. **M5 AI** (when the backend is ready): enable the `AIInsightCard`, smart reorder and assistant sheet behind the flag.

---

## 5. Backend gaps that affect the mobile app (to raise with the backend team)

| Gap | Impact on app | Suggested fix |
|---|---|---|
| No refresh token (1h JWT) | Staff get logged out mid-shift | Add refresh tokens, or a longer-lived device session |
| Notifications are in-app/SSE only | No alerts when the app is closed, and SSE dies in the background on mobile | **Push notifications** (Expo Push / FCM / APNs) + device-token endpoint |
| No currency / timezone on business | Revenue shown without a currency; "today" is a UTC day | Add `currency` and `timezone` to Business; reports in local time |
| `soldBy` / `createdBy` are IDs only | Need an extra members lookup to show names | Include `soldByName` / `createdByName` |
| Category is free text, no list endpoint | Filter chips need a list of categories | `GET /products/categories` (distinct) |
| No images on products/recipes | Sell grid is text-only | Optional `imageUrl` + upload |
| No password reset or invitations | Onboarding friction | Roadmap items already listed in the BRD |
| Shared read state for notifications | One person reading an alert clears it for everyone | Per-user read state (an open question in the BRD) |
| Employees can see revenue | May be undesirable | Decide (open question in the BRD); the app can hide it by role |
| No sale cancellation | Mistakes need a manual RETURN | Roadmap: cancel with automatic return |

The app can ship without fixing these. For each one, the design shows the workaround: hiding revenue by role, a members cache, text-only tiles and a currency setting kept on the device.

---

## 6. What I need from you before starting design
1. Enable the Figma connector and tell me the target file or team project. Otherwise I'll create a new file.
2. Brand assets, if any exist: name, logo, colours, fonts.
3. App languages and default currency.
4. Whether employees should see revenue figures.
5. Phone-only, or phone + tablet POS layout.

Once those are answered, I'll start with **step 3.4.1, the three style tiles**, and then continue in the order above.
