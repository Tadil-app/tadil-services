# Data audit log

Every creation, change and deletion of business data is logged, with its author
and the values before and after. Staff with the `audit_logs.read` permission
search it in the admin under **Activity log** (`/audit-logs`).

## How it works

1. **Capture**: PostgreSQL triggers write to `audit.log` in the same transaction
   as the change. Cascaded deletes, bulk updates and manual SQL are logged too;
   a rolled-back change is not.
2. **Author**: `AuditInterceptor` (one per API) opens a context with the
   signed-in user. `DbClient` passes it to PostgreSQL on writes, through the
   transaction-local `tadil.audit` setting. Without a request (seed, script,
   manual SQL) there is no author and `source` is the SQL client name, if any.
3. **Search**: `GET /api/audit-logs`, 30 days by default, with cursor pagination.
   There is no total count, because counting slows down as the log grows. A
   search running for more than 5 seconds is stopped (HTTP 408).

The table lives in its own `audit` schema, which Prisma does not manage.

## Performance

- Reads of the application are unchanged, and it never reads the log itself.
- A write costs one `set_config` plus one insert per changed row.
- The log is partitioned by month, so indexes restart small every month and
  searches only open the months they cover.

`scripts/test-audit-log.ts` checks the behaviour, not the timings.

## What is not logged

- Technical tables, and tables that are already logs: staff sessions, tokens,
  MFA and throttling, `StaffAudit`, device tokens, push dispatches, order
  request waves and recipients. The list is `UNTRACKED` in the test script.
- Values of `users.loginToken`, `StaffAccount.passwordHash`, `chats.content` and
  `districts.boundaries`: the log shows `[hidden]`, only telling they changed.
- Updates that change nothing, or only `updatedAt`.

The log holds personal data (names, phones, addresses), including that of
deleted users. Grant `audit_logs.read` accordingly.

## Adding a table

Call `audit.track` in the migration that creates it, listing the columns whose
values must stay hidden:

```sql
SELECT audit.track('public."my-table"', 'secretColumn');
```

Then add its label to `audit.tables` in
`apps/tadil-admin-web-client/src/i18n/audit-messages.ts`. `npm run test:audit`
fails when a table is neither tracked nor listed in `UNTRACKED`.

A new WebSocket gateway must declare `@UseInterceptors(AuditInterceptor)`: Nest
does not apply global interceptors to gateways.

## Retention

The log keeps the current month and the 6 before it; older months are deleted
for good. `AUDIT_RETENTION_MONTHS` (admin API) changes that number; an invalid
value deletes nothing and logs a warning. The admin API runs `audit.maintain()` at
startup and every day; it also creates the partitions of the next 6 months.

## Testing

`npm run test:audit` needs `TADIL_DB` to point to a migrated local database
whose name ends in `_preview` or `_auth_test`.
