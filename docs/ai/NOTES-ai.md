# Review notes for the AI repository

Reviewed: `leman2307/inventory-intelligence`, branch `feature/live-inventory-intelligence`, now at V3.1 (`39a2457`).
Run in Docker against the backend's `main` (`e8005ad`) with 90 days of sample sales for two businesses; 159 tests pass.

**What works:** forecasts differ per business. The user's token is forwarded. No token or a bad token gives 401, a user
outside the business 403, another business's item 404. The app uses it as documented.

## Fixed in V3.1 (checked)

- Items tracked for over 366 days no longer fail: an item created 400 days ago now answers with 359 days of history.
- ERP timeout is configurable (`ERP_TIMEOUT`, default 90 seconds).
- `/insights` and `/intelligence/demo` answer 404 unless `ENABLE_DEMO_ENDPOINTS=true`.
- The Docker image listens on `PORT`.

## Still open

1. **V3.1 is not on `main`.** `main` is still the old version (`502ad2c`), so anyone who clones the repository gets that.
   Please merge the branch.
2. `/docs` (the interactive API page) is still open without a login. Switch it off in production.
3. Consumption counts sales only, so wasted stock makes `days_left` look longer than it is (the guide says so).
