const ALERT_PATH = '/api/ops/http-errors';
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

export type HttpAlertEvent = {
  status: number;
  method: string;
  path: string;
  source: 'dashboard' | 'api';
  actorEmail?: string;
  host?: string;
};

export function shouldAlertHttpStatus(status: number | undefined): boolean {
  return status === 413 || (typeof status === 'number' && status >= 500);
}

export function sanitizeAlertPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return null;
  const path = trimmed.split('?')[0].split('#')[0];
  if (path.length < 2 || path.length > 200) return null;
  if (!path.startsWith('/api/')) return null;
  if (path === ALERT_PATH || path.startsWith(`${ALERT_PATH}/`)) return null;
  if (!/^\/api\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]+$/.test(path)) return null;
  return path;
}

export function sanitizeAlertMethod(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const method = raw.trim().toUpperCase();
  return ALLOWED_METHODS.has(method) ? method : null;
}

export function alertRecipient(): string | null {
  const configured = (process.env.ALERT_EMAIL ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured.length) return configured.join(', ');
  const from = process.env.STAFF_MAIL_FROM ?? '';
  const angled = from.match(/<([^>]+)>/);
  if (angled?.[1]) return angled[1].trim();
  const smtpUser = (process.env.STAFF_SMTP_USER ?? '').trim();
  return smtpUser || null;
}

export function alertCooldownSeconds(): number {
  const raw = Number(process.env.ALERT_COOLDOWN_SECONDS ?? 900);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 900;
}
