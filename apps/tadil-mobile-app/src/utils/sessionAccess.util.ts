export type StoredSessionAction = "ignore" | "restore" | "sign-out";

/**
 * A 401 only ends the session when the server refused the token that is
 * currently in memory and that same token is the one saved on the phone.
 * A newer login saved on the phone is restored. A stale request, or a call
 * that went out without a token, leaves the saved login alone.
 */
export function unauthorizedSessionAction(
  currentToken: string,
  failedBearer: string,
  storedToken: string,
): StoredSessionAction {
  if (!failedBearer || failedBearer !== currentToken) return "ignore";
  if (storedToken && storedToken !== failedBearer) return "restore";
  return "sign-out";
}

/** Reads the bearer from an Axios config headers object. */
export function bearerFromHeaders(headers: unknown): string {
  if (!headers) return "";
  if (typeof headers === "string") return bearerValue(headers);
  if (typeof headers !== "object") return "";

  const record = headers as Record<string, unknown> & { get?: (name: string) => unknown };
  if (typeof record.get === "function") {
    const fromGetter = record.get("Authorization") ?? record.get("authorization");
    const parsed = bearerFromHeaders(fromGetter);
    if (parsed) return parsed;
  }
  return bearerFromHeaders(record.Authorization ?? record.authorization);
}

function bearerValue(value: string): string {
  const match = /^Bearer\s+(\S+)/i.exec(value.trim());
  return match?.[1] ?? "";
}

/**
 * Where a signed-in user may continue after a login redirect.
 * The path must stay inside that user's own area, so a tailor notification
 * cannot open a customer page and the reverse.
 */
export function redirectForSignedInUser(role: string, redirect: unknown): string | undefined {
  const path = Array.isArray(redirect) ? redirect[0] : redirect;
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/login")) {
    return;
  }
  const root = role === "tailor" ? "/tailor" : role === "courier" ? "/courier" : role === "customer" ? "/customer" : "";
  if (!root) return;
  if (path === root || path.startsWith(`${root}/`)) return path;
}
