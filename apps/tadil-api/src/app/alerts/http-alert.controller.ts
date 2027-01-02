import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthenticatedRoute } from '../auth/decorators/authenticated.decorator';
import { HttpAlertService } from './http-alert.service';

type StaffRequest = Request & {
  staffUser?: { email?: string };
};

@Controller('ops')
@ApiTags('Ops')
export class HttpAlertController {
  constructor(private readonly alerts: HttpAlertService) {}

  @Post('http-errors')
  @AuthenticatedRoute()
  @HttpCode(204)
  async report(
    @Req() req: StaffRequest,
    @Body()
    body: {
      status?: unknown;
      method?: unknown;
      path?: unknown;
    }
  ): Promise<void> {
    await this.alerts.notify({
      status: body?.status,
      method: body?.method,
      path: body?.path,
      source: 'dashboard',
      actorEmail: req.staffUser?.email,
      host: req.headers['x-forwarded-host']?.toString() || req.headers.host,
    });
  }
}
