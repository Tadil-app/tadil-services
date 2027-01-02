import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { StaffMailService } from '../auth/staff-mail.service';
import {
  alertCooldownSeconds,
  alertRecipient,
  HttpAlertEvent,
  sanitizeAlertMethod,
  sanitizeAlertPath,
  shouldAlertHttpStatus,
} from './http-alert';

@Injectable()
export class HttpAlertService implements OnModuleDestroy {
  private readonly logger = new Logger(HttpAlertService.name);
  private readonly redis: Redis | null;
  private readonly memory = new Map<string, number>();

  constructor(private readonly mail: StaffMailService) {
    const url = process.env.REDIS_URL;
    this.redis = url
      ? new Redis(url, {
          maxRetriesPerRequest: 1,
          enableReadyCheck: true,
        })
      : null;
    this.redis?.on('error', (error) => {
      this.logger.warn(`Redis error: ${error.message}`);
    });
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  async notify(input: {
    status: unknown;
    method: unknown;
    path: unknown;
    source: HttpAlertEvent['source'];
    actorEmail?: string;
    host?: string;
  }): Promise<boolean> {
    const status = Number(input.status);
    const method = sanitizeAlertMethod(input.method);
    const path = sanitizeAlertPath(input.path);
    if (!shouldAlertHttpStatus(status) || !method || !path) return false;

    const event: HttpAlertEvent = {
      status,
      method,
      path,
      source: input.source,
      actorEmail: input.actorEmail,
      host: input.host,
    };
    if (!(await this.claim(event))) return false;

    const to = alertRecipient();
    if (!to) {
      this.logger.error('No ALERT_EMAIL or staff mailbox configured for HTTP alerts');
      return false;
    }

    const when = new Date().toISOString();
    const subject = `[Tadil] HTTP ${event.status} on ${event.method} ${event.path}`;
    const lines = [
      `A ${event.status} response was returned by the admin ${event.source}.`,
      '',
      `Time: ${when}`,
      `Host: ${event.host || 'unknown'}`,
      `Request: ${event.method} ${event.path}`,
      `Staff: ${event.actorEmail || 'unknown'}`,
      '',
      event.status === 413
        ? '413 means the upload was rejected as too large, often by the dashboard proxy before the API saw it.'
        : 'A 5xx response means the admin API or its proxy failed while handling the request.',
    ];
    const text = lines.join('\n');
    const html = `<p>A <strong>${event.status}</strong> response was returned by the admin ${event.source}.</p>
<ul>
<li>Time: ${escapeHtml(when)}</li>
<li>Host: ${escapeHtml(event.host || 'unknown')}</li>
<li>Request: ${escapeHtml(event.method)} ${escapeHtml(event.path)}</li>
<li>Staff: ${escapeHtml(event.actorEmail || 'unknown')}</li>
</ul>
<p>${
      event.status === 413
        ? '413 means the upload was rejected as too large, often by the dashboard proxy before the API saw it.'
        : 'A 5xx response means the admin API or its proxy failed while handling the request.'
    }</p>`;

    const sent = await this.mail.sendOpsAlert(to, subject, text, html);
    if (!sent) this.logger.error(`HTTP alert was not emailed: ${subject}`);
    return sent;
  }

  private async claim(event: HttpAlertEvent): Promise<boolean> {
    const key = `tadil:http-alert:${event.status}:${event.method}:${event.path}`;
    const ttl = alertCooldownSeconds();
    if (this.redis) {
      try {
        const claimed = await this.redis.set(key, '1', 'EX', ttl, 'NX');
        return claimed === 'OK';
      } catch (error) {
        this.logger.warn(
          `Redis alert cooldown failed: ${
            error instanceof Error ? error.message : error
          }`
        );
      }
    }
    const now = Date.now();
    const until = this.memory.get(key) ?? 0;
    if (until > now) return false;
    this.memory.set(key, now + ttl * 1000);
    return true;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
