import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { Request } from 'express';
import { HttpAlertService } from './http-alert.service';
import { shouldAlertHttpStatus } from './http-alert';

@Catch()
export class HttpAlertFilter
  extends BaseExceptionFilter
  implements ExceptionFilter
{
  constructor(
    private readonly alerts: HttpAlertService,
    adapterHost: HttpAdapterHost
  ) {
    super(adapterHost.httpAdapter);
  }

  override catch(exception: unknown, host: ArgumentsHost) {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    if (shouldAlertHttpStatus(status) && host.getType() === 'http') {
      const request = host.switchToHttp().getRequest<
        Request & { staffUser?: { email?: string } }
      >();
      const path = request.originalUrl || request.url || '';
      void this.alerts.notify({
        status,
        method: request.method,
        path: path.startsWith('/api/')
          ? path
          : `/api${path.startsWith('/') ? path : `/${path}`}`,
        source: 'api',
        actorEmail: request.staffUser?.email,
        host:
          request.headers['x-forwarded-host']?.toString() || request.headers.host,
      });
    }
    super.catch(exception, host);
  }
}
