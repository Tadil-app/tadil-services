import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CommonModule } from '../common/common.module';
import { AuditInterceptor } from './audit.interceptor';
import { AuditLogsController } from './audit-logs.controller';
import { AuditMaintenanceService } from './audit-maintenance.service';

@Module({
  imports: [CommonModule],
  controllers: [AuditLogsController],
  providers: [
    AuditMaintenanceService,
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AuditModule {}
