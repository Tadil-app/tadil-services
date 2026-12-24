import { PrismaClient } from '@prisma/client';
import { withAuditContext } from './auditContext';

export class DbClient extends PrismaClient {
  constructor(databaseUrl: string) {
    super({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });
    return withAuditContext(this);
  }
}
