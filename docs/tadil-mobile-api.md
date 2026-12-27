# Tadil Mobile API

## Overview
`tadil-mobile-api` is the NestJS-based backend application responsible for serving the Mobile App (`tadil-mobile-app`).

## Responsibilities
- Authenticating mobile users via phone number.
- Serving pre-defined and custom models for customers.
- Handling the complete order lifecycle across 10 states with automated history tracking.
- Checkout retries: `POST /customer/orders` accepts `checkoutKey`. The same key returns the same order. Payment confirm and pending-order reconcile only move a `pending` order once.
- Order-action retries: tailor accept / confirm-receipt / mark-ready and courier accept / pickup succeed when the same actor already completed that step. A second notification is not sent.
- Chat retries: `sendMessage` accepts `clientMessageId`. The same id returns the stored message without a second broadcast. Chat and customer uploads store a file under an id derived from the user and the bytes, so a retry reuses the same object.
- Orchestrating multi-party commission distribution (Customer -> Tailor/Couriers) upon order completion.
- Managing city-based order visibility and routing for tailors and couriers.
- Soft-launch coverage: a city is served when it has ≥1 tailor and ≥1 courier; public waitlist signup; rejection of addresses/orders outside served markets.
- Providing wallet balance and payout request management for service providers.
- **Real-time Communication**: Implements a Socket.io WebSocket Gateway for instant message delivery and room management (per order and per role).
- **Media Processing**: Specialized endpoints for uploading voice recordings and images for chat, with automated URL mapping.
- **Caching**: Public catalog, location, and file GETs send `Cache-Control` so Railway CDN can serve them. When `REDIS_URL` is set, those reads are also cached in Redis and invalidated when the admin API or a worker address changes.
- **Health**: `GET /api/health` checks the database and returns `{ "status": "ok" }` with `Cache-Control: no-store`.
- **Rate limits**: requests are limited per client IP. Login and signup are also limited per phone number. Waitlist, uploads, and chat sends have tighter budgets. Over the limit the API returns HTTP 429 with `Retry-After`. Counters use Redis when `REDIS_URL` is set, otherwise process memory. In production, or when `TRUST_PROXY=true`, the API trusts one proxy hop for the client IP.

## Location
`apps/tadil-mobile-api`

## Functional tests
HTTP coverage for the mobile app API is described in
[Mobile API functional tests](./tadil-mobile-api-functional-tests.md).

