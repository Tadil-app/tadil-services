/** Public legal site (Privacy / Terms / Support). */
const LEGAL_PAGES_BASE =
  (import.meta.env.VITE_LEGAL_PAGES_URL as string | undefined)?.replace(/\/$/, "") ||
  "https://tadil-legal-pages-production.up.railway.app";

/** Support WhatsApp: Saudi local form shown in the UI. */
export const SUPPORT_WHATSAPP_DISPLAY = "0568381112";

/** E.164 without "+" for https://wa.me/… */
export const SUPPORT_WHATSAPP_E164 = "966568381112";

export const PRIVACY_POLICY_URL = `${LEGAL_PAGES_BASE}/privacy/`;
export const TERMS_OF_USE_URL = `${LEGAL_PAGES_BASE}/terms/`;

export function supportWhatsAppUrl(): string {
  return `https://wa.me/${SUPPORT_WHATSAPP_E164}`;
}
