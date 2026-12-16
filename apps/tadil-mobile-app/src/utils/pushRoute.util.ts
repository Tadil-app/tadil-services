/** Roles that register for push and can open an alert. */
export const PUSH_ROLES = ["customer", "tailor", "courier"] as const;
export type PushRole = (typeof PUSH_ROLES)[number];

export function isPushRole(role: string | null | undefined): role is PushRole {
  return PUSH_ROLES.includes(role as PushRole);
}

/** iOS sometimes nests the FCM data dictionary one level down. */
export function normalizePushData(
  data: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!data) return {};
  if (typeof data.type === "string") return data;
  const nested = data.data;
  if (typeof nested === "string") {
    try {
      const parsed = JSON.parse(nested) as unknown;
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    } catch {
      /* the value is not a JSON object */
    }
  }
  if (nested && typeof nested === "object") return nested as Record<string, unknown>;
  return data;
}

/**
 * Where tapping an order or chat alert leads. The push carries the order
 * reference; each role's order screen opens an order by it. A push meant for
 * another role (a phone shared between accounts) opens nothing.
 */
export function getPushOrderPath(
  role: string | null | undefined,
  data: Record<string, unknown> | null | undefined,
): string | undefined {
  const payload = normalizePushData(data);
  if (!isPushRole(role)) return;
  const type = typeof payload.type === "string" ? payload.type : "";
  if (!type.startsWith(`${role}.`)) return;

  const reference = typeof payload.reference === "string" ? payload.reference.trim() : "";
  if (!reference) return `/${role}/orders`;

  // Courier details use `:id`; customer and tailor use `:orderId` — both take the reference.
  return `/${role}/orders/${encodeURIComponent(reference)}`;
}

/** Whether this alert is a chat message (not an order-pool / assignment alert). */
export function isChatPush(data: Record<string, unknown> | null | undefined): boolean {
  const type = normalizePushData(data).type;
  return typeof type === "string" && type.endsWith(".chatMessage");
}
