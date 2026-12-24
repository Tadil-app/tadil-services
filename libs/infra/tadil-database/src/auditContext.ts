import { AsyncLocalStorage } from 'node:async_hooks';
import type { PrismaClient } from '@prisma/client';

/** Who is behind the current request; stored with every audited write. */
export interface AuditContext {
  source: 'admin' | 'mobile';
  requestId: string;
  actorType?: string;
  actorId?: string;
  actorName?: string;
}

interface Store {
  context: AuditContext;
  /** The context is already set on the running transaction. */
  inTransaction: boolean;
}

const storage = new AsyncLocalStorage<Store>();

/** Database writes made inside `callback` are attributed to `context`. */
export function runWithAuditContext<T>(context: AuditContext, callback: () => T): T {
  return storage.run({ context, inTransaction: false }, callback);
}

const WRITE_OPERATIONS = [
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
] as const;

type RawClient = Pick<PrismaClient, '$executeRaw'>;

/** Local to the transaction, so it can never leak to another pooled request. */
const setContext = (client: RawClient, context: AuditContext) =>
  client.$executeRaw`SELECT set_config('tadil.audit', ${JSON.stringify(context)}, true)`;

/**
 * Tells the audit triggers who is writing. The triggers do the logging, so
 * this only adds one `set_config` per write; reads are left untouched.
 */
export function withAuditContext<T extends PrismaClient>(client: T): T {
  const write = async ({ args, query }: { args: any; query: (args: any) => any }) => {
    const store = storage.getStore();
    if (!store || store.inTransaction) return query(args);
    const [, result] = await client.$transaction([
      setContext(client, store.context),
      query(args),
    ]);
    return result;
  };

  const extended: any = client.$extends({
    query: {
      $allModels: Object.fromEntries(
        WRITE_OPERATIONS.map((operation) => [operation, write])
      ),
    },
  });

  const transaction = async (input: any, options?: any) => {
    const store = storage.getStore();
    if (!store || store.inTransaction) return extended.$transaction(input, options);
    return storage.run({ ...store, inTransaction: true }, async () => {
      if (typeof input === 'function') {
        return extended.$transaction(async (tx: any) => {
          await setContext(tx, store.context);
          return input(tx);
        }, options);
      }
      const [, ...results] = await extended.$transaction(
        [setContext(extended, store.context), ...input],
        options
      );
      return results;
    });
  };

  return new Proxy(client, {
    get(target, property) {
      if (property === '$transaction') return transaction;
      return property in extended ? extended[property] : Reflect.get(target, property);
    },
  });
}
