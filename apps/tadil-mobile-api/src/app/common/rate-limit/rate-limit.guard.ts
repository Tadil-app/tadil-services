import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import {
  clientIp,
  rateLimitRules,
  shouldSkipRateLimit,
} from './rate-limit.policy';
import { RateLimitService } from './rate-limit.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly rateLimit: RateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http' || !this.rateLimit.enabled()) return true;

    const http = context.switchToHttp();
    const request = http.getRequest<{
      method?: string;
      originalUrl?: string;
      url?: string;
      ip?: string;
      body?: { phone?: unknown };
      socket?: { remoteAddress?: string };
    }>();
    const response = http.getResponse<{
      setHeader: (name: string, value: string) => void;
    }>();

    const method = request.method ?? 'GET';
    const url = request.originalUrl ?? request.url ?? '';
    if (shouldSkipRateLimit(method, url)) return true;

    const decision = await this.rateLimit.consume(
      rateLimitRules(method, url, clientIp(request), request.body?.phone)
    );

    response.setHeader('X-RateLimit-Limit', String(decision.limit));
    response.setHeader('X-RateLimit-Remaining', String(decision.remaining));

    if (decision.allowed) return true;

    response.setHeader('Retry-After', String(decision.retryAfterSec));
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many requests. Try again later.',
        error: 'Too Many Requests',
      },
      HttpStatus.TOO_MANY_REQUESTS
    );
  }
}
