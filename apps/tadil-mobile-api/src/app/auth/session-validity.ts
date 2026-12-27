import type { JwtPayload } from 'jsonwebtoken';

type SessionPayload = JwtPayload & { authTimeMs?: unknown };

/** Prefer the millisecond issue time; fall back to JWT iat seconds for older tokens. */
export function tokenIssuedAtMs(payload: SessionPayload): number | undefined {
  if (typeof payload.authTimeMs === 'number' && Number.isFinite(payload.authTimeMs)) {
    return payload.authTimeMs;
  }
  if (typeof payload.iat === 'number') return payload.iat * 1000;
  return undefined;
}

export function isSessionValid(
  issuedAtMs: number | undefined,
  validAfter: Date | null
): boolean {
  if (!validAfter) return true;
  return typeof issuedAtMs === 'number' && issuedAtMs >= validAfter.getTime();
}

/** Exact logout instant so the current token is revoked even in the same second. */
export function sessionCutoff(now = Date.now()): Date {
  return new Date(now);
}
