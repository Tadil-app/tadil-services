import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CommonModule } from '../common/common.module';
import { AuditInterceptor } from './audit.interceptor';
import { AuditLogsController } from './audit-logs.controller';
import { AuditMaintenanceService } from './audit-maintenance.service';
import { CacheInvalidateInterceptor } from '../common/cache/cache-invalidate.interceptor';

@Module({
  imports: [CommonModule],
  controllers: [AuditLogsController],
  providers: [
    AuditMaintenanceService,
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: CacheInvalidateInterceptor },
  ],
})
export class AuditModule {}
