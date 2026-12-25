import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { CacheService } from './cache.service';

@Injectable()
export class CacheInvalidateInterceptor implements NestInterceptor {
  constructor(private readonly cache: CacheService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<{
      method?: string;
      originalUrl?: string;
      url?: string;
    }>();
    const method = (request.method ?? 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next.handle();
    }

    const path = request.originalUrl ?? request.url ?? '';
    if (path.startsWith('/api/auth') || path.startsWith('/api/staff')) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        void this.cache.bumpAll();
      })
    );
  }
}
