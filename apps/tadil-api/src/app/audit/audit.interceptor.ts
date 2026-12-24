import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { runWithAuditContext } from '@tadil-database';

/** Attributes the database writes of a request to the signed-in staff member. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const staff = context.switchToHttp().getRequest().staffUser;
    const audit = {
      source: 'admin' as const,
      requestId: randomUUID(),
      ...(staff && { actorType: 'staff', actorId: staff.id, actorName: staff.name }),
    };
    return new Observable((subscriber) =>
      runWithAuditContext(audit, () => next.handle().subscribe(subscriber))
    );
  }
}
