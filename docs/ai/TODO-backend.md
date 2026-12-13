# AI insights: to-do for the Backend repo

Each business needs forecasts and suggestions learned from its own sales. These lists split that work between the three repositories.

## To-do
1. Add `trackedSince` to the inventory item response (today it has no creation date).
2. Give the out-of-stock days of an item, or confirm the AI service can work them out from stock movements.
3. A development-only way to create months of **sample** sales with past dates, clearly marked as sample (the sales API records them as now).
4. Decide the day boundary: consumption is grouped by UTC day, the cafés are in UTC+4.
5. Add the AI service to `docker compose` (optional).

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
