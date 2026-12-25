import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { httpCacheControl } from './http-cache.policy';

@Injectable()
export class HttpCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<{ method?: string; originalUrl?: string; url?: string }>();
    const response = http.getResponse<{
      getHeader: (name: string) => unknown;
      setHeader: (name: string, value: string) => void;
    }>();

    if (!response.getHeader('Cache-Control')) {
      const policy = httpCacheControl(
        request.method ?? 'GET',
        request.originalUrl ?? request.url ?? ''
      );
      if (policy) response.setHeader('Cache-Control', policy);
    }

    return next.handle();
  }
}
