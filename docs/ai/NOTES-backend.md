# Review notes for the backend repository

Reviewed: `smart-inventory-management-system`, `main` at `e8005ad`, built with Docker and used by the AI service and
the app.

**What works:** `trackedSince`, `outOfStockDays`, business time zones and the sample sales tool all behave as
documented, on an existing database too (migration 007). Nothing needs fixing for the AI feature.

## Before putting it online

1. Set your own `JWT_SECRET` (32+ characters) and database password.
2. Set `SWAGGER_ENABLED=false`, and leave `SAMPLE_DATA_ENABLED` unset. If you want sample history on the hosted demo,
   turn it on only while creating it.
3. The server port comes from `SERVER_PORT`. Hosts that pass `PORT` need `SERVER_PORT` set to the same value.
4. Outside compose, set `SPRING_DOCKER_COMPOSE_ENABLED=false` (the Dockerfile already does), `DB_URL`, `DB_USERNAME`
   and `DB_PASSWORD`. Free databases allow few connections, so set `DB_POOL_SIZE=5`.

## Worth knowing

5. Report ranges are limited to 366 days. The AI service does not respect that yet (see its notes); no change needed
   here.
