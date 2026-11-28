/**
 * UI label only. The API decides whether payment is actually skipped
 * (`CHECKOUT_SKIP_PAYMENT`, hard-blocked in production).
 */
export function isCheckoutPaymentBypassEnabled(): boolean {
  return import.meta.env.VITE_CHECKOUT_SKIP_PAYMENT === 'true';
}
