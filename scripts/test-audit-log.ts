import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { DbClient } from '../libs/infra/tadil-database/src/dbClient';
import {
  runWithAuditContext,
  type AuditContext,
} from '../libs/infra/tadil-database/src/auditContext';

const url = process.env.TADIL_DB || 'postgresql://localhost/missing';
const target = new URL(url);
if (
  !['localhost', '127.0.0.1'].includes(target.hostname) ||
  !/_(preview|auth_test)$/.test(target.pathname)
)
  throw new Error(
    'This writable test requires an isolated local *_preview or *_auth_test database'
  );

/** Technical tables and tables that are already logs. Anything else must be tracked. */
const UNTRACKED = [
  '_prisma_migrations',
  'StaffAudit',
  'StaffLoginThrottle',
  'StaffMfaChallenge',
  'StaffSession',
  'StaffToken',
  'StaffTrustedDevice',
  'device-tokens',
  'order-request-recipients',
  'order-request-waves',
  'push-dispatches',
];

const db = new DbClient(url);
const actor = (name: string): AuditContext => ({
  source: 'admin',
  requestId: randomUUID(),
  actorType: 'staff',
  actorId: `id-${name}`,
  actorName: name,
});
const logs = (entityId: string): Promise<any[]> =>
  db.$queryRaw`SELECT * FROM audit.log WHERE entity_id = ${entityId} ORDER BY id`;
const extra = (id: string, price = 10) => ({
  id,
  englishName: `Extra ${id}`,
  arabicName: 'a',
  urduName: 'u',
  hindiName: 'h',
  bengaliName: 'b',
  price,
});
const user = (id: string) => ({
  id,
  phone: id,
  firstName: 'Ali',
  lastName: 'Test',
  role: 'customer' as const,
  loginToken: 'secret-token',
});

async function main() {
  const untracked: { name: string }[] = await db.$queryRaw`
    SELECT c.relname AS name FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
      AND NOT EXISTS (
        SELECT 1 FROM pg_trigger t WHERE t.tgrelid = c.oid AND t.tgname = 'audit_write'
      )`;
  assert.deepEqual(
    untracked.map((row) => row.name).filter((name) => !UNTRACKED.includes(name)),
    [],
    'New tables must call audit.track() in their migration, or be listed in UNTRACKED'
  );

  // Create, update and delete, each attributed to its author.
  const id = randomUUID();
  const alice = actor('Alice');
  await runWithAuditContext(alice, async () => {
    await db.extra.create({ data: extra(id) });
    const updated = await db.extra.update({ where: { id }, data: { price: 20 } });
    assert.equal(updated.price, 20, 'the write result is returned unchanged');
    await db.extra.update({ where: { id }, data: { price: 20 } });
    await db.extra.delete({ where: { id } });
  });
  const crud = await logs(id);
  assert.deepEqual(crud.map((row) => row.action), ['INSERT', 'UPDATE', 'DELETE'], 'no-op updates are skipped');
  assert.deepEqual([crud[1].before, crud[1].after], [{ price: 10 }, { price: 20 }]);
  assert.equal(crud[2].before.englishName, `Extra ${id}`);
  assert.equal(crud[0].entity_label, `Extra ${id}`);
  for (const row of crud) {
    assert.equal(row.actor_id, alice.actorId);
    assert.equal(row.request_id, alice.requestId);
    assert.equal(row.source, 'admin');
  }

  // Interactive transaction: attributed when committed, absent when rolled back.
  const kept = randomUUID();
  const lost = randomUUID();
  await runWithAuditContext(actor('Bob'), async () => {
    await db.$transaction(async (tx) => {
      await tx.extra.create({ data: extra(kept) });
      await tx.extra.updateMany({ where: { id: kept }, data: { price: 30 } });
    });
    await assert.rejects(
      db.$transaction(async (tx) => {
        await tx.extra.create({ data: extra(lost) });
        throw new Error('rollback');
      })
    );
  });
  assert.equal(await db.extra.count({ where: { id: lost } }), 0, 'writes stay inside the transaction');
  assert.deepEqual((await logs(kept)).map((row) => row.actor_name), ['Bob', 'Bob']);
  assert.deepEqual(await logs(lost), []);

  // Batch transaction: atomic, attributed, and results keep their positions.
  const batch = await runWithAuditContext(actor('Carol'), () =>
    db.$transaction([
      db.extra.update({ where: { id: kept }, data: { price: 40 } }),
      db.extra.update({ where: { id: kept }, data: { price: 50 } }),
    ])
  );
  assert.deepEqual(batch.map((row) => row.price), [40, 50]);
  assert.deepEqual((await logs(kept)).slice(2).map((row) => row.actor_name), ['Carol', 'Carol']);
  await runWithAuditContext(actor('Carol'), () =>
    assert.rejects(
      db.$transaction([
        db.extra.update({ where: { id: kept }, data: { price: 60 } }),
        db.extra.update({ where: { id: 'missing' }, data: { price: 60 } }),
      ])
    )
  );
  assert.equal((await db.extra.findUniqueOrThrow({ where: { id: kept } })).price, 50);

  // Concurrent requests share the pool without mixing up authors.
  const ids = Array.from({ length: 40 }, () => randomUUID());
  await Promise.all(
    ids.map((rowId) =>
      runWithAuditContext(actor(rowId), async () => {
        await db.extra.create({ data: extra(rowId) });
      })
    )
  );
  for (const rowId of ids) assert.equal((await logs(rowId))[0].actor_name, rowId);

  // No request behind the write: no author left over from a previous one.
  await db.extra.deleteMany({ where: { id: { in: [...ids, kept] } } });
  assert.equal((await logs(ids[0]))[1].actor_id, null);

  // Secrets are hidden and cascaded deletes are logged.
  const customer = randomUUID();
  const address = randomUUID();
  await runWithAuditContext(actor('Dave'), async () => {
    await db.user.create({
      data: {
        ...user(customer),
        addresses: {
          create: { id: address, cityNameAr: 'x', cityNameEn: 'x', cityNameBn: 'x', cityNameHi: 'x', cityNameUr: 'x' },
        },
      },
    });
    await db.user.update({ where: { id: customer }, data: { loginToken: 'other-secret' } });
    await db.user.delete({ where: { id: customer } });
  });
  const userLogs = await logs(customer);
  assert.equal(userLogs.length, 3);
  assert(!/secret/.test(JSON.stringify(userLogs.map((row) => [row.before, row.after]))), 'loginToken is hidden');
  assert.deepEqual(userLogs[1].after, { loginToken: '[hidden]' });
  const addressLogs = await logs(address);
  assert.deepEqual(addressLogs.map((row) => [row.action, row.actor_name]), [
    ['INSERT', 'Dave'],
    ['DELETE', 'Dave'],
  ]);

  // Maintenance: idempotent, never drops recent months, drops the old ones.
  await db.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS audit.log_2020_01 PARTITION OF audit.log FOR VALUES FROM ('2020-01-01+00') TO ('2020-02-01+00')`
  );
  const partitions = async () =>
    (
      (await db.$queryRaw`SELECT relname FROM pg_class WHERE relnamespace = 'audit'::regnamespace AND relkind = 'r'`) as {
        relname: string;
      }[]
    ).map((row) => row.relname);
  await db.$executeRaw`SELECT audit.maintain()`;
  assert((await partitions()).includes('log_2020_01'), 'everything is kept without a retention');
  await db.$executeRaw`SELECT audit.maintain(12::int)`;
  const remaining = await partitions();
  assert(!remaining.includes('log_2020_01'));
  assert.equal(remaining.length, 8, 'current month, next six and the default one');
  assert((await logs(id)).length === 3);

  console.log('Audit log checks passed.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
