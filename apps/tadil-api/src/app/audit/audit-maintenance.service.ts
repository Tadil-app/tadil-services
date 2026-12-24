import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DbClient } from '@tadil-database';

const DAY = 24 * 60 * 60_000;
const DEFAULT_RETENTION_MONTHS = '6';

/** Prepares the upcoming monthly partitions and deletes the months past the retention. */
@Injectable()
export class AuditMaintenanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuditMaintenanceService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbClient) {}

  onModuleInit() {
    void this.run();
    this.timer = setInterval(() => void this.run(), DAY);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async run() {
    const value = process.env.AUDIT_RETENTION_MONTHS?.trim() || DEFAULT_RETENTION_MONTHS;
    const valid = /^[1-9]\d{0,3}$/.test(value);
    if (!valid)
      this.logger.warn('AUDIT_RETENTION_MONTHS must be a positive number of months; nothing is deleted');
    try {
      await this.db.$executeRaw`SELECT audit.maintain(${valid ? Number(value) : null}::int)`;
    } catch (error) {
      // Six months of partitions exist ahead, so the next daily run can catch up.
      this.logger.error('Audit log maintenance failed', error as Error);
    }
  }
}
