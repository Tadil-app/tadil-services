import { createHash } from 'crypto';

export type RateLimitRule = {
  name: string;
  id: string;
  limit: number;
  windowSec: number;
};

const LOGIN_PATH = /^\/api\/auth\/login\/?$/;
const COMPLETE_PROFILE_PATH = /^\/api\/auth\/complete-profile\/?$/;
const WAITLIST_PATH = /^\/api\/locations\/waitlist\/?$/;
const UPLOAD_PATH =
  /^\/api\/(?:customer\/files\/upload|chat\/upload)\/?$/;
const HEALTH_PATH = /^\/api\/health\/?$/;

export function requestPath(url: string): string {
  const path = (url.split('?')[0] ?? url).replace(/\/+$/, '');
  return path || '/';
}

export function shouldSkipRateLimit(method: string, url: string): boolean {
  if (method === 'OPTIONS' || method === 'HEAD') return true;
  return HEALTH_PATH.test(requestPath(url));
}

export function rateLimitRules(
  method: string,
  url: string,
  ip: string,
  phone?: unknown
): RateLimitRule[] {
  const path = requestPath(url);
  const verb = method.toUpperCase();
  const rules: RateLimitRule[] = [];

  if (verb === 'POST' && LOGIN_PATH.test(path)) {
    rules.push({
      name: 'login-ip',
      id: ip,
      limit: envInt('RATE_LIMIT_LOGIN_IP', 20),
      windowSec: envInt('RATE_LIMIT_LOGIN_WINDOW_SEC', 15 * 60),
    });
    const phoneId = phoneKey(phone);
    if (phoneId) {
      rules.push({
        name: 'login-phone',
        id: phoneId,
        limit: envInt('RATE_LIMIT_LOGIN_PHONE', 8),
        windowSec: envInt('RATE_LIMIT_LOGIN_WINDOW_SEC', 15 * 60),
      });
    }
  }

  if (verb === 'PUT' && COMPLETE_PROFILE_PATH.test(path)) {
    rules.push({
      name: 'signup-ip',
      id: ip,
      limit: envInt('RATE_LIMIT_SIGNUP_IP', 15),
      windowSec: envInt('RATE_LIMIT_LOGIN_WINDOW_SEC', 15 * 60),
    });
    const phoneId = phoneKey(phone);
    if (phoneId) {
      rules.push({
        name: 'signup-phone',
        id: phoneId,
        limit: envInt('RATE_LIMIT_LOGIN_PHONE', 8),
        windowSec: envInt('RATE_LIMIT_LOGIN_WINDOW_SEC', 15 * 60),
      });
    }
  }

  if (verb === 'POST' && WAITLIST_PATH.test(path)) {
    rules.push({
      name: 'waitlist-ip',
      id: ip,
      limit: envInt('RATE_LIMIT_WAITLIST_IP', 8),
      windowSec: envInt('RATE_LIMIT_WAITLIST_WINDOW_SEC', 60 * 60),
    });
  }

  if (verb === 'POST' && UPLOAD_PATH.test(path)) {
    rules.push({
      name: 'upload-ip',
      id: ip,
      limit: envInt('RATE_LIMIT_UPLOAD_IP', 40),
      windowSec: envInt('RATE_LIMIT_UPLOAD_WINDOW_SEC', 60 * 60),
    });
  }

  rules.push({
    name: 'global-ip',
    id: ip,
    limit: envInt('RATE_LIMIT_GLOBAL_IP', 300),
    windowSec: envInt('RATE_LIMIT_GLOBAL_WINDOW_SEC', 60),
  });

  return rules;
}

export function chatSendRule(userId: string): RateLimitRule {
  return {
    name: 'chat-send',
    id: userId,
    limit: envInt('RATE_LIMIT_CHAT_SEND', 30),
    windowSec: envInt('RATE_LIMIT_CHAT_WINDOW_SEC', 60),
  };
}

export function clientIp(request: {
  ip?: string;
  socket?: { remoteAddress?: string };
}): string {
  const raw = request.ip || request.socket?.remoteAddress || 'unknown';
  return raw.replace(/^::ffff:/, '');
}

function phoneKey(phone: unknown): string | undefined {
  if (typeof phone !== 'string') return undefined;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return undefined;
  return createHash('sha256').update(digits).digest('hex').slice(0, 32);
}

function envInt(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
