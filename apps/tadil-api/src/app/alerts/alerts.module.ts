import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module';
import { HttpAlertController } from './http-alert.controller';
import { HttpAlertFilter } from './http-alert.filter';
import { HttpAlertService } from './http-alert.service';

@Module({
  imports: [AuthModule],
  controllers: [HttpAlertController],
  providers: [
    HttpAlertService,
    { provide: APP_FILTER, useClass: HttpAlertFilter },
  ],
})
export class AlertsModule {}
