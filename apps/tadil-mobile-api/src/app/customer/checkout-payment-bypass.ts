/**
 * Local-only checkout bypass: place the order without Moyasar.
 * Hard-disabled when NODE_ENV or Railway env is production.
 */
export function isCheckoutPaymentBypassEnabled(): boolean {
  if (process.env.CHECKOUT_SKIP_PAYMENT !== 'true') return false;
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.RAILWAY_ENVIRONMENT_NAME === 'production') return false;
  return true;
}
