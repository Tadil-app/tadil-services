import { Global, Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { AuthModule } from '../auth/auth.module';
import { DevicesController } from './devices.controller';
import {
  ChatNotifierProvider,
  DeviceTokensProvider,
  OrderNotifierProvider,
  PushSenderProvider,
} from './notifications.providers';

/** Global so any controller that moves an order (or sends a chat) can announce it. */
@Global()
@Module({
  imports: [CommonModule, AuthModule],
  controllers: [DevicesController],
  providers: [PushSenderProvider, OrderNotifierProvider, ChatNotifierProvider, DeviceTokensProvider],
  exports: [OrderNotifierProvider, ChatNotifierProvider],
})
export class NotificationsModule {}
