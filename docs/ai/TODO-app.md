# AI insights: to-do for the App repo (horeca-mobile)

Each business needs forecasts and suggestions learned from its own sales. These lists split that work between the three repositories.

## To-do
1. Add the `origin` remote, then create branch `ai-insights` from `master`.
2. Setting `EXPO_PUBLIC_AI_URL`. When it is empty, nothing about AI appears.
3. A small separate client for the AI service that sends the user's token only to that address. HTTPS required outside this PC (extend `app.config.js`).
4. Insights card on the stock item screen (`src/app/(app)/stock-item/[id].tsx`): forecast chart (reuse `src/features/Bars.tsx`), days left, unusual use.
5. Suggested purchase shown to managers only (`src/lib/permissions.ts`).
6. States: loading, "still learning (N days)", AI unavailable (the rest of the screen keeps working), offline.
7. English and Azerbaijani text.
8. Test-first: write the test list, get your approval, then code. Screen tests use a fake AI service, so this need not wait for the AI repo.
9. README: how to run the AI service and forward port 8000 to the emulator.

## Shared agreement (the same in all three lists)
`GET /businesses/{businessId}/items/{inventoryId}/intelligence?target_days=7&lead_days=1`
with the logged-in user's `Authorization: Bearer <token>`.

| Field | Meaning |
|---|---|
| `method` | `none`, `average`, `weekday` or `model` |
| `history_days` | days of history used |
| `unit` | the item's unit |
| `daily_forecast` | list of `{date, quantity}`, empty when `none` |
| `days_left` | number or null |
| `unusual_use` | `{is_unusual, percent}` or null |
| `suggested_purchase` | number or null |

Codes and numbers only, no English sentences: the app shows English and Azerbaijani.
Errors: 401 / 403 / 404 passed on from the backend.
