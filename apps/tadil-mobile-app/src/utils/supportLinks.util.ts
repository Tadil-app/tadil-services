/** Public legal site (Privacy / Terms / Support). */
const LEGAL_PAGES_BASE =
  (import.meta.env.VITE_LEGAL_PAGES_URL as string | undefined)?.replace(/\/$/, "") ||
  "https://tadil-legal-pages-production.up.railway.app";

/** Support WhatsApp: number shown in the UI (country code, no "+"). */
export const SUPPORT_WHATSAPP_DISPLAY = "966568681112";

/** E.164 without "+" for https://wa.me/… */
export const SUPPORT_WHATSAPP_E164 = "966568681112";

export const PRIVACY_POLICY_URL = `${LEGAL_PAGES_BASE}/privacy/`;
export const TERMS_OF_USE_URL = `${LEGAL_PAGES_BASE}/terms/`;

export function supportWhatsAppUrl(): string {
  return `https://wa.me/${SUPPORT_WHATSAPP_E164}`;
}
