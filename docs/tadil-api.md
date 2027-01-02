# Tadil Admin API

## Overview
`tadil-api` is the NestJS-based backend application responsible for serving the Admin Dashboard (`tadil-admin-web-client`).

## Responsibilities
- Managing users (tailors, couriers, customers).
- Managing models, sections, alterations, extras, and informations. `POST /api/models/create` returns `{ "id": "<modelId>" }` so the dashboard can attach photos afterwards. Unit tests: `npm run test:admin-models`. Functional upload checks: `npm run test:admin-api:functional`.
- Handling login request approvals and rejections for tailors and couriers.
- Monitoring all orders with status, tailor, and courier filtering.
- Reviewing, per order, which tailors and couriers were asked and whether they accepted, refused, or did not react.
- Managing manual tailor assignments for pending orders.
- Fulfilling and rejecting payout requests from service providers.
- Providing data to the admin web client for overall platform management.
- **Health**: `GET /api/health` is public, checks the database, and returns `{ "status": "ok" }`.
- **HTTP alerts**: the dashboard reports `413` and `5xx` responses to `POST /api/ops/http-errors`. The API also emails those statuses when it handles the failure itself. Recipients come from `ALERT_EMAIL`, otherwise the staff mailbox. The same status and path is emailed at most once per `ALERT_COOLDOWN_SECONDS` (15 minutes by default). Unit tests: `npm run test:admin-alerts`.

## Location
`apps/tadil-api`
