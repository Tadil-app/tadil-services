# Tadil Admin Web Client

## Overview
`tadil-admin-web-client` is a Vue 3-based administrative dashboard for managing the Tadil platform.

## Responsibilities
- Managing the catalog of models, sections, alterations, and extras. Photo uploads are compressed in the browser, then sent one image per request. Unit tests: `npm run test:admin-web`.
- Reporting dashboard `413` and `5xx` API responses so the admin API can email an alert.
- Managing user roles (customers, tailors, couriers).
- Approving or rejecting tailor/courier login requests.
- Viewing platform-wide metrics and orders.
- Reviewing request notifications sent to tailors and couriers, grouped by order, with search filters.

## Tech Stack
- Vue 3 (Composition API)
- Vite
- Tailwind CSS v4
- Vue Router & Vue I18n

## Location
`apps/tadil-admin-web-client`
