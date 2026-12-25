# Mobile API functional tests

These tests exercise the HTTP API served to `tadil-mobile-app` (`tadil-mobile-api`).
They run against a live API, an isolated PostgreSQL database, and MinIO.

## What is covered

- Public locations, markets, waitlist, catalog, and delivery fee
- `Cache-Control` on public catalog/location/file GETs, and `no-store` on private or mutating routes
- Customer signup, login, profile, and addresses
- Tailor and courier login approval
- Order lifecycle from checkout to customer receipt, with local payment skip
- Retries of checkout (`checkoutKey`), file uploads, tailor/courier actions, and customer receipt
- Wallet, devices, chat upload/history, waybill, and signed files
- Authorization failures and logout session revocation

Payment confirmation against Moyasar is skipped locally through `CHECKOUT_SKIP_PAYMENT=true`.

## Run locally

PostgreSQL and MinIO must be up (`docker compose up -d postgresql minio`).
The runner creates `tadil_mobile_api_functional_test`, seeds fixtures, starts the
API on port `4455`, then runs the Postman collection.

```sh
npm install -g postman-cli
npm run test:mobile-api:functional
```

The development database `tadil` is left unchanged.

## CI

The GitHub workflow `.github/workflows/mobile-api-functional.yml` runs on every
pull request. It starts PostgreSQL and MinIO, then executes the same npm script.
`.github/workflows/pr-unit-tests.yml` also runs on every pull request: API cache
unit tests (`npm run test:cache`), mobile app cache unit tests (`npm run test:cache:app`),
and idempotency unit tests (`npm run test:idempotency`).

The Postman collection lives in `postman/collections/Tadil Mobile API`.
