/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TADIL_MOBILE_API_URL?: string;
  readonly VITE_MOYASAR_PUBLISHABLE_KEY?: string;
  readonly VITE_GOOGLE_PAY_MERCHANT_ID?: string;
  readonly VITE_GOOGLE_MAPS_KEY?: string;
  /** Optional override for Privacy / Terms base URL (no trailing slash). */
  readonly VITE_LEGAL_PAGES_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
