/**
 * Saudi mobile numbers, with or without country code:
 * - 05XXXXXXXX / 5XXXXXXXX
 * - +9665XXXXXXXX / 9665XXXXXXXX / 009665XXXXXXXX
 * Normalized storage form matches the rest of the app: 05XXXXXXXX.
 */
export function extractSaudiMobileDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  let local = digits;

  if (local.startsWith("00966")) {
    local = local.slice(5);
  } else if (local.startsWith("966")) {
    local = local.slice(3);
  }

  if (local.length === 10 && local.startsWith("05")) {
    return local;
  }
  if (local.length === 9 && local.startsWith("5")) {
    return `0${local}`;
  }

  return null;
}

export function isValidSaudiPhone(phone: string): boolean {
  return extractSaudiMobileDigits(phone) !== null;
}

export function normalizeSaudiPhone(phone: string): string {
  return extractSaudiMobileDigits(phone) ?? phone.trim();
}
