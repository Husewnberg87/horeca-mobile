# AI insights: what it means for the backend

For the developer of the backend (`smart-inventory-management-system`). You don't need any machine learning knowledge.

## What we are adding

The app will show, for each stock item of each business: how much will probably be used in the coming days, how many
days the stock will last, whether today's use is unusually high, and how much to buy.

Those answers come from a new **AI service**.

## What "AI service" means

A **second, separate server program**, next to your Spring Boot backend. It is written in Python (FastAPI) and lives in
its own repository, [inventory-intelligence](https://github.com/leman2307/inventory-intelligence), owned by the AI
developer. It is not a paid or external product such as ChatGPT, and it is not part of your code.

It only does calculations. It has no users and no database of its own for business data: it **reads from your backend
over the same REST API the app uses**.

```
                    your existing calls
   App  ───────────────────────────────────▶  Backend (port 8080)  ──▶  PostgreSQL
    │                                              ▲
    │  "insights for item 12, please"              │  reads the item and its history,
    │   + the user's login token                   │  with that same token
    ▼                                              │
   AI service (port 8000)  ────────────────────────┘
```

## One request, step by step

1. A user opens a stock item in the app.
2. The app calls the AI service, sending the token it got from your `/auth/login`.
3. The AI service calls your backend with `Authorization: Bearer <that token>`.
4. Your backend checks the token and the business membership, **as it does today**.
5. The AI service works out the forecast from what you returned and answers the app.

So **you don't need new login logic, a service account or an API key**. A user can only get insights for data your
backend already lets them read. The AI service does not need your `JWT_SECRET`.

## What the AI service will call

These already exist:

| Call | Used for |
|---|---|
| `GET /api/v1/businesses/{businessId}/inventory/{inventoryId}` | Current stock, minimum, unit |
| `GET /api/v1/businesses/{businessId}/reports/consumption/{inventoryId}?from=&to=` | Quantity used by sales per day |
| `GET /api/v1/businesses/{businessId}/inventory/{inventoryId}/movements?from=&to=` | Finding days when the item was out of stock |

## Your to-do list

### 1. Add `trackedSince` to the inventory item response (needed)

**Why:** the consumption report lists only days that had sales. The AI must count the other days as zero, but only from
the day the item started being tracked. Otherwise an item added last week looks as if it sold nothing for months.

**What:** the value already exists as `inventory.created_at` (`AuditableEntity.getCreatedAt()`), so no database change.
Add a field to `InventoryResponse` and pass it in `InventoryMapper.toResponse`.

```json
{
  "id": 12,
  "productName": "Coffee beans",
  "currentQuantity": 600,
  "minimumStockThreshold": 500,
  "unit": "g",
  "status": "IN_STOCK",
  "trackedSince": "2026-09-01T08:15:00Z"
}
```

(Other fields stay as they are. Values here are examples.)

**Done when:** `GET .../inventory/{inventoryId}` returns it.

### 2. Out-of-stock days (probably no work)

**Why:** if an item ran out, nothing sold because there was nothing to sell. The AI must skip those days.

**What:** each movement already has `previousQuantity`, `newQuantity` and `createdAt`, so the AI service can work this
out from the movements list. **Please just confirm** that every stock change writes a movement, including the first one
(`INITIAL_STOCK`).

### 3. Sample sales history for development (needed to test)

**Why:** forecasts need weeks or months of sales, and the API records every sale at the current time.

**What:** a development-only script or seeder that writes past sales for two or three demo businesses.

- Cover at least 90 days, with busier weekends and some quiet days, and make the businesses behave differently.
- Keep the data consistent: `sale`, `sale_item` and `stock_movement` rows, with
  `newQuantity = previousQuantity + quantity`, ending at the item's current stock.
- Set `inventory.created_at` before the first sale.
- Name the businesses so they are clearly sample data (for example "Sample Café A"), and never run it on real data.

**Done when:** the consumption report of a sample item returns about 90 days of figures.

### 4. Which day a sale belongs to (decide together)

The consumption report groups by **UTC** day. The cafés are in UTC+4, so a sale at 02:00 local time counts for the day
before. Either keep UTC (simplest, fine for a demo) or group by local time. Tell the AI developer which.

### 5. Run it with docker compose (optional)

Once the AI repository has a working `Dockerfile`, add it as a second service so one `docker compose up` starts
everything. The port is 8000, and inside compose it reaches the backend at `http://app:8080`.

## Not your job

The forecasting, training the model, the new `/intelligence` endpoint (AI developer) and everything on screen (app
developer).

## For reference: what the app will get from the AI service

This is **the AI service's** endpoint, not one you build.

`GET /businesses/{businessId}/items/{inventoryId}/intelligence?target_days=7&lead_days=1`, with the user's
`Authorization: Bearer <token>`.

| Field | Meaning |
|---|---|
| `method` | `none`, `average`, `weekday` or `model`: how the forecast was made |
| `history_days` | days of history used |
| `unit` | the item's unit |
| `daily_forecast` | list of `{date, quantity}`, empty when `none` |
| `days_left` | how many days the stock will last, or null |
| `unusual_use` | `{is_unusual, percent}` or null |
| `suggested_purchase` | how much to buy, or null |

Codes and numbers only, because the app shows English and Azerbaijani. Errors 401, 403 and 404 from your backend are
passed on unchanged.
