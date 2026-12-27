import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CustomerModule } from './customer/customer.modules';
import { AppController } from './app.controller';
import { HealthController } from './health.controller';
import { CommonModule } from './common/common.module';
import { AuditInterceptor } from './common/audit.interceptor';
import { HttpCacheInterceptor } from './common/cache/http-cache.interceptor';
import { RateLimitGuard } from './common/rate-limit/rate-limit.guard';
import { TailorModule } from './tailor/tailor.module';
import { CourierModule } from './courier/courier.module';
import { AuthModule } from './auth/auth.module';
import { WalletModule } from './wallet/wallet.module';
import { ChatModule } from './chat/chat.module';
import { LocationsModule } from './locations/locations.module';
import { WaybillModule } from './common/waybill/waybill.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [CommonModule, CustomerModule, TailorModule, CourierModule, AuthModule, WalletModule, ChatModule, LocationsModule, WaybillModule, NotificationsModule],
  controllers: [AppController, HealthController],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    { provide: APP_INTERCEPTOR, useClass: HttpCacheInterceptor },
  ],
})
export class AppModule {}
