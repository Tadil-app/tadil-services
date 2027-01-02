export const NATIVE_PAYMENT_RETURN_URL =
  "https://tadil-mobile-app-production-1db5.up.railway.app/payment-return.html";

/**
 * Moyasar only accepts an http(s) callback. Native iOS runs on
 * capacitor://localhost. Native Android must not use its WebView origin as
 * the callback either: after a bank redirect that origin is unreachable.
 * Both native apps return through the hosted HTTPS page.
 * The hosted website keeps its own origin.
 */
export function moyasarCallbackUrl(options: {
  origin: string;
  nativeApp: boolean;
  paymentReturnUrl?: string;
}): string {
  const paymentReturnUrl =
    options.paymentReturnUrl ?? NATIVE_PAYMENT_RETURN_URL;

  if (options.nativeApp || !/^https?:\/\//i.test(options.origin)) {
    return paymentReturnUrl;
  }

  return `${options.origin}/customer/checkout/verify`;
}

/** Moyasar live keys refuse to render on an http origin. */
export function moyasarLiveKeyRequiresHttps(options: {
  publishableKey: string;
  protocol: string;
}): boolean {
  return (
    options.publishableKey.startsWith("pk_live") && options.protocol === "http:"
  );
}
