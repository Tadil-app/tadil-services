/** Roles that register for push and can open an alert. */
export const PUSH_ROLES = ["customer", "tailor", "courier"] as const;
export type PushRole = (typeof PUSH_ROLES)[number];

export function isPushRole(role: string | null | undefined): role is PushRole {
  return PUSH_ROLES.includes(role as PushRole);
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
  if (!isPushRole(role)) return;
  const type = typeof data?.type === "string" ? data.type : "";
  if (!type.startsWith(`${role}.`)) return;

  const reference = typeof data?.reference === "string" ? data.reference.trim() : "";
  if (!reference) return `/${role}/orders`;

  // Courier details use `:id`; customer and tailor use `:orderId` — both take the reference.
  return `/${role}/orders/${encodeURIComponent(reference)}`;
}

/** Whether this alert is a chat message (not an order-pool / assignment alert). */
export function isChatPush(data: Record<string, unknown> | null | undefined): boolean {
  const type = typeof data?.type === "string" ? data.type : "";
  return type.endsWith(".chatMessage");
}
