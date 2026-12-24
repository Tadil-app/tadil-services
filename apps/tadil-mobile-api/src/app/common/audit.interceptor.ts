import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { runWithAuditContext } from '@tadil-database';

/**
 * Attributes the database writes of a request or socket message to the
 * signed-in user. Nest does not apply global interceptors to gateways, so
 * those must declare it with `@UseInterceptors`.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const user =
      context.getType() === 'ws'
        ? context.switchToWs().getClient().user
        : context.switchToHttp().getRequest().user;
    const audit = {
      source: 'mobile' as const,
      requestId: randomUUID(),
      ...(user?.sub && { actorType: user.role, actorId: user.sub, actorName: user.phone }),
    };
    return new Observable((subscriber) =>
      runWithAuditContext(audit, () => next.handle().subscribe(subscriber))
    );
  }
}
