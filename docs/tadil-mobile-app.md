# Tadil Mobile App

## Overview
`tadil-mobile-app` is the primary interface for customers to request tailoring services and for tailors/couriers to manage their orders.

## Responsibilities
- Role-based routing and navigation guards (Customer, Tailor, Courier).
- Customer flow: Browsing models, requesting custom alterations, managing cart and checkout (with address selection and payment integration).
- Tailor flow: Dashboard with city-filtered orders, accepting/declining assignments, marking work as ready, and wallet management.
- Courier flow: Pickup and delivery management for both initial and return trips.
- Visual Order Progress: Vertical timeline in order details views showing status history timestamps.
- Multi-language support (English, Arabic, Bengali, Hindi, Urdu).

## Key Features & Optimizations

### Catalog and location cache
Public catalog, fee, and location reads are stored in Pinia memory and Capacitor Preferences with a short TTL (a few minutes; boundaries last a day). Those same GET requests omit the `Authorization` header so the Railway CDN can share one cached response across users.

### Soft-launch city coverage
Customers and guests must pick a city on first open (`CityGateView`). A city is available only when it has at least one tailor and one courier; otherwise users land on a waitlist screen. Address creation and order placement are also rejected by the API outside those markets. Tailors and couriers skip the gate.

### Guest Mode & Smart Routing
The app supports unauthenticated browsing to maximize conversion rates.
- **Unrestricted Catalog:** Guests can browse predefined and custom models, and build their cart without logging in (after choosing a served city).
- **Smart Redirects:** The Vue Router intercepts protected actions (like proceeding to checkout). It redirects the user to the login screen, appending a `?redirect` query parameter, ensuring they are seamlessly returned to their intended destination post-login.
- **Defensive UI:** Protected views (like the Dashboard) use `onIonViewWillEnter` to block unauthorized background API calls during fast Ionic tab transitions, providing an `EmptyState` prompt for guests.

### Payment Integration (Moyasar 3DS)
The app integrates Moyasar's inline payment form. Card payments can navigate the WebView to the bank for 3D Secure (3DS) authentication.
- **Inline Rendering:** The standard credit card form renders natively within the DOM (`CheckoutView.vue`).
- **Checkout retries:** The app stores a `checkoutKey` for the current cart. Retrying create-order, including cash on delivery, reuses that key so a lost response cannot open a second order. If a previous checkout is still pending payment, checkout resumes that order instead of creating another.
- **Payment return:** HTTP(S) app origins return to `/customer/checkout/verify`. The iOS `capacitor://localhost` origin uses the hosted `/payment-return.html`, because Moyasar requires an HTTP(S) callback. In a native WebView, that page uses `Capacitor.getServerUrl()` to reload the local verification route with the payment query. It does not depend on an `appUrlOpen` listener in the app document that the bank navigation already replaced. Outside the native WebView it uses `tadil://checkout/verify`.
- **Recovery:** The hosted return page always has visible instructions and a retry link, localized for all five app languages without loading the Vue bundle. It does not claim payment success from callback parameters; server-side verification remains authoritative. Nginx serves this page with `Cache-Control: no-store`. Deploying the mobile web service updates this return path for existing iOS installations without a new native build.
- **Return-page language:** The page follows the app's Settings selection: it reads the native `Preferences` key `locale` through the injected bridge, or the app's `localStorage.locale` cache in a browser on the same origin. Missing or unsupported settings use Arabic, matching the app default, rather than the device language. Storage errors are logged and native reads are limited to one second so localization cannot block the payment return.
- **Payment diagnostics:** A return with `status=failed&message=DECLINED` reports a generic refusal, not its exact cause. Use the payment `id` in the Moyasar Live dashboard and `metadata.order_id` to correlate the order and inspect provider details. HTTP 200 on the return page only confirms that its HTML was served.

### Real-time Communication (Order Chat)
A full-featured chat system integrated into the order management flow.
- **Dual Channels**: Separate, private chat rooms for "Customer-Tailor" and "Customer-Courier" coordination.
- **Multimedia Support**: Standard text messages, voice recordings with a built-in player, and camera-integrated image sharing.
- **WebSockets**: Leverages `socket.io-client` for immediate, refresh-free communication.
- **Send retries**: Each outgoing message carries a `clientMessageId`. If the acknowledgement is lost, the app retries with the same id so the chat does not show the message twice.

### Local-First Image Storage
To minimize server load and improve performance, user-uploaded images for **Custom Models** are stored locally on the device's filesystem (`Directory.Data`) while items are in the cart.
- **Just-in-Time Upload**: Images are only uploaded to the platform API at the final stage of order creation.
- **Selective Processing**: The app automatically skips processing for predefined models (admin-created), as their assets are already hosted on the server.
- **Automatic Cleanup**: Temporary local files are deleted immediately after a successful checkout.

### Custom vs. Predefined Items
The app distinguishes between two primary ordering paths:
1. **Predefined Models**: Uses a hierarchical structure of `sections` and `alterations`.
2. **Custom Models**: Uses a flat list of `alterations` with `customCoordinates` representing user pinpoints on their uploaded photo.

## Tech Stack
- Vue 3 (Composition API)
- Ionic Framework
- Capacitor
- Tailwind CSS

## Location
`apps/tadil-mobile-app`
