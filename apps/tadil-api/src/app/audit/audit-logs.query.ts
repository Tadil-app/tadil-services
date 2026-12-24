import { BadRequestException, RequestTimeoutException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { DbClient } from '@tadil-database';
import type { AuditLogDto, AuditLogPageDto } from './dtos/auditLog.dto';

export interface AuditLogFilters {
  search?: string;
  action?: string;
  table?: string;
  entityId?: string;
  actorId?: string;
  requestId?: string;
  dateFrom?: string;
  dateTo?: string;
  cursor?: string;
  pageSize?: string;
}

const ACTIONS = ['INSERT', 'UPDATE', 'DELETE'];
const DEFAULT_PERIOD_DAYS = 30;
const DAY = 24 * 60 * 60_000;
/** A search that is too broad is stopped instead of loading the database. */
const SEARCH_TIMEOUT_MS = 5000;

type Row = Omit<AuditLogDto, 'at' | 'actorName'> & { at: Date; actorName: string | null };

function dateOf(value: string | undefined, label: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (isNaN(date.getTime())) throw new BadRequestException(`Invalid ${label}`);
  return date;
}

function cursorOf(value: string | undefined) {
  if (!value) return undefined;
  const [at, id] = value.split('_');
  const date = new Date(at);
  if (isNaN(date.getTime()) || !/^\d{1,18}$/.test(id ?? ''))
    throw new BadRequestException('Invalid cursor');
  return { at: date, id };
}

/** Ids of the people whose name, email or phone matches the search. */
async function findActorIds(db: DbClient, search: string): Promise<string[]> {
  const contains = { contains: search, mode: 'insensitive' as const };
  const [first, ...rest] = search.split(/\s+/);
  const [staff, users] = await Promise.all([
    db.staffAccount.findMany({
      where: { OR: [{ name: contains }, { email: contains }] },
      select: { id: true },
      take: 50,
    }),
    db.user.findMany({
      where: {
        OR: [
          { firstName: contains },
          { lastName: contains },
          { phone: { contains: search } },
          ...(rest.length
            ? [
                {
                  firstName: { contains: first, mode: 'insensitive' as const },
                  lastName: { contains: rest.join(' '), mode: 'insensitive' as const },
                },
              ]
            : []),
        ],
      },
      select: { id: true },
      take: 50,
    }),
  ]);
  return [...staff, ...users].map((row) => row.id);
}

/** Current names; the one stored in the log is the fallback for deleted users. */
async function findActorNames(db: DbClient, rows: Row[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.flatMap((row) => row.actorId ?? []))];
  if (!ids.length) return new Map();
  const [staff, users] = await Promise.all([
    db.staffAccount.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
    db.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, lastName: true },
    }),
  ]);
  return new Map([
    ...staff.map((row) => [row.id, row.name] as const),
    ...users.map((row) => [row.id, `${row.firstName} ${row.lastName}`.trim()] as const),
  ]);
}

export async function searchAuditLogs(
  db: DbClient,
  filters: AuditLogFilters
): Promise<AuditLogPageDto> {
  const size = Math.min(100, Math.max(1, parseInt(filters.pageSize ?? '50', 10) || 50));
  const to = dateOf(filters.dateTo, 'dateTo') ?? new Date();
  // The period is always bounded so only the partitions it covers are read.
  const from =
    dateOf(filters.dateFrom, 'dateFrom') ?? new Date(to.getTime() - DEFAULT_PERIOD_DAYS * DAY);
  const cursor = cursorOf(filters.cursor);
  if (filters.action && !ACTIONS.includes(filters.action))
    throw new BadRequestException('Invalid action');

  const where: Prisma.Sql[] = [Prisma.sql`at >= ${from}`, Prisma.sql`at <= ${to}`];
  if (cursor)
    where.push(Prisma.sql`(at, id) < (${cursor.at}, ${cursor.id}::bigint)`);
  // Inlined (it is one of ACTIONS) so the partial index on deletions can be used.
  if (filters.action) where.push(Prisma.raw(`action = '${filters.action}'`));
  if (filters.table) where.push(Prisma.sql`table_name = ${filters.table}`);
  if (filters.entityId) where.push(Prisma.sql`entity_id = ${filters.entityId}`);
  if (filters.actorId) where.push(Prisma.sql`actor_id = ${filters.actorId}`);
  if (filters.requestId) where.push(Prisma.sql`request_id = ${filters.requestId}`);

  const search = filters.search?.trim().slice(0, 200);
  if (search) {
    const actorIds = await findActorIds(db, search);
    const prefix = `${search.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
    where.push(
      Prisma.sql`(entity_id = ${search} OR lower(entity_label) LIKE ${prefix} OR actor_id = ANY(${actorIds}))`
    );
  }

  let rows: Row[];
  try {
    [, rows] = await db.$transaction([
      db.$queryRaw`SELECT set_config('statement_timeout', ${String(SEARCH_TIMEOUT_MS)}, true)`,
      // One extra row tells whether there is a next page: counting everything
      // would get slower as the log grows.
      db.$queryRaw<Row[]>`
        SELECT id::text, at, action, table_name AS "table", entity_id AS "entityId",
          entity_label AS "entityLabel", actor_type AS "actorType", actor_id AS "actorId",
          actor_name AS "actorName", source, request_id AS "requestId", before, after
        FROM audit.log
        WHERE ${Prisma.join(where, ' AND ')}
        ORDER BY at DESC, id DESC
        LIMIT ${size + 1}`,
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.meta?.code === '57014')
      throw new RequestTimeoutException('Search too broad, narrow the period or the filters');
    throw error;
  }

  const page = rows.slice(0, size);
  const last = page.at(-1);
  const names = await findActorNames(db, page);
  return {
    data: page.map((row) => ({
      ...row,
      at: row.at.toISOString(),
      actorName: (row.actorId && names.get(row.actorId)) || row.actorName,
    })),
    nextCursor: rows.length > size && last ? `${last.at.toISOString()}_${last.id}` : null,
  };
}
