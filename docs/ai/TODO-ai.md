# AI insights: to-do for the AI repo (inventory-intelligence)

Each business needs forecasts and suggestions learned from its own sales. These lists split that work between the three repositories.

## To-do
1. Agree the endpoint above, and add a `LICENSE`.
2. Accept the user's token and forward it to the backend. Remove the shared service login and API key from this route (`main.py`, `erp_client.py`).
3. Read the item and its daily consumption, and fill days without sales with 0 from `trackedSince` (`preprocessing.py`, `intelligence.py`). Stop discarding history.
4. Leave out days when the item was out of stock. Leave today out of training.
5. Fallback by history: under 7 days `none`, 7+ `average`, 21+ `weekday`, 60+ `model` only if it beats the average in a backtest.
6. Make training work for any item (`features.py`, `forecasting.py`, `predict.py`), cached per business and item, retrained daily. No committed model files for real data.
7. Unusual use based on the item's own variation instead of a fixed 20% (`rules.py`).
8. Suggested purchase: forecast over `target_days + lead_days`, plus a safety margin and the minimum stock, minus current stock, never below 0.
9. Tests: two businesses get different results, no access to another business, new item, out-of-stock days.
10. Docker image and run instructions; listen on port 8000.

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
