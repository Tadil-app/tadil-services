-- Data audit log. It lives in its own schema because Prisma cannot model
-- partitioned tables or triggers: keeping it out of "public" avoids drift.
-- See docs/audit-log.md.
CREATE SCHEMA IF NOT EXISTS audit;

CREATE TABLE audit.log (
    id           BIGSERIAL      NOT NULL,
    at           TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
    action       TEXT           NOT NULL, -- INSERT | UPDATE | DELETE
    table_name   TEXT           NOT NULL,
    entity_id    TEXT,
    entity_label TEXT,
    actor_type   TEXT,                    -- staff | customer | tailor | courier
    actor_id     TEXT,
    actor_name   TEXT,
    source       TEXT,                    -- admin | mobile, else the SQL client name
    request_id   TEXT,
    before       JSONB,                   -- UPDATE: changed columns only
    after        JSONB,
    PRIMARY KEY (at, id)
) PARTITION BY RANGE (at);

CREATE INDEX log_table_idx  ON audit.log (table_name, at, id);
CREATE INDEX log_entity_idx ON audit.log (entity_id, at, id);
CREATE INDEX log_actor_idx  ON audit.log (actor_id, at, id);
CREATE INDEX log_label_idx  ON audit.log (lower(entity_label) text_pattern_ops);
-- Deletions are rare but the most searched; other writes do not pay for this one.
CREATE INDEX log_delete_idx ON audit.log (at, id) WHERE action = 'DELETE';

-- Safety net: a write never fails because a monthly partition is missing.
CREATE TABLE audit.log_default PARTITION OF audit.log DEFAULT;

-- Creates the partitions of the current and next 6 months. With a retention,
-- also drops the months older than it (instant, unlike a DELETE).
CREATE FUNCTION audit.maintain(retention_months INT DEFAULT NULL) RETURNS void
LANGUAGE plpgsql
SET lock_timeout = '3s'
SET timezone = 'UTC'
AS $$
DECLARE
    month_start TIMESTAMPTZ;
    part        TEXT;
BEGIN
    PERFORM pg_advisory_xact_lock(8192742);

    FOR i IN 0..6 LOOP
        month_start := date_trunc('month', now()) + make_interval(months => i);
        part := 'log_' || to_char(month_start, 'YYYY_MM');
        IF to_regclass('audit.' || part) IS NULL THEN
            EXECUTE format(
                'CREATE TABLE audit.%I PARTITION OF audit.log FOR VALUES FROM (%L) TO (%L)',
                part, month_start, month_start + interval '1 month'
            );
        END IF;
    END LOOP;

    IF retention_months IS NOT NULL THEN
        IF retention_months < 1 THEN
            RAISE EXCEPTION 'retention_months must be at least 1';
        END IF;
        FOR part IN
            SELECT c.relname
            FROM pg_inherits i
            JOIN pg_class c ON c.oid = i.inhrelid
            WHERE i.inhparent = 'audit.log'::regclass
              AND c.relname ~ '^log_\d{4}_\d{2}$'
              AND c.relname < 'log_' || to_char(
                    date_trunc('month', now()) - make_interval(months => retention_months),
                    'YYYY_MM')
        LOOP
            EXECUTE format('DROP TABLE audit.%I', part);
        END LOOP;
    END IF;
END;
$$;

SELECT audit.maintain();

-- Row trigger. Its arguments are the columns whose values must not be stored
-- (secrets, private messages, bulky geometry): only the fact that they changed
-- is kept. The author comes from the `tadil.audit` setting, set by DbClient.
CREATE FUNCTION audit.capture() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    hidden  CONSTANT JSONB := '"[hidden]"';
    ctx     JSONB := nullif(current_setting('tadil.audit', true), '')::jsonb;
    old_row JSONB;
    new_row JSONB;
    row_    JSONB;
    before_ JSONB;
    after_  JSONB;
BEGIN
    IF TG_OP <> 'INSERT' THEN old_row := to_jsonb(OLD); END IF;
    IF TG_OP <> 'DELETE' THEN new_row := to_jsonb(NEW); END IF;
    row_ := coalesce(new_row, old_row);

    IF TG_OP = 'UPDATE' THEN
        SELECT
            jsonb_object_agg(n.key, CASE WHEN n.key = ANY (TG_ARGV) THEN hidden ELSE old_row -> n.key END),
            jsonb_object_agg(n.key, CASE WHEN n.key = ANY (TG_ARGV) THEN hidden ELSE n.value END)
        INTO before_, after_
        FROM jsonb_each(new_row) n
        WHERE n.key <> 'updatedAt' AND n.value IS DISTINCT FROM old_row -> n.key;

        IF after_ IS NULL THEN RETURN NULL; END IF;
    ELSE
        before_ := old_row;
        after_ := new_row;
        FOR i IN 0..TG_NARGS - 1 LOOP
            IF row_ ->> TG_ARGV[i] IS NOT NULL THEN
                before_ := before_ || jsonb_build_object(TG_ARGV[i], hidden);
                after_ := after_ || jsonb_build_object(TG_ARGV[i], hidden);
            END IF;
        END LOOP;
    END IF;

    INSERT INTO audit.log (
        action, table_name, entity_id, entity_label,
        actor_type, actor_id, actor_name, source, request_id, before, after
    ) VALUES (
        TG_OP,
        TG_TABLE_NAME,
        -- "A" is the first side of Prisma's implicit many-to-many tables.
        coalesce(row_ ->> 'id', row_ ->> 'A', row_ ->> 'accountId'),
        left(coalesce(
            row_ ->> 'reference',
            row_ ->> 'englishName',
            row_ ->> 'nameEn',
            nullif(trim(concat_ws(' ', row_ ->> 'firstName', row_ ->> 'lastName')), ''),
            row_ ->> 'name'
        ), 200),
        ctx ->> 'actorType',
        ctx ->> 'actorId',
        ctx ->> 'actorName',
        coalesce(ctx ->> 'source', nullif(current_setting('application_name', true), '')),
        ctx ->> 'requestId',
        before_,
        after_
    );
    RETURN NULL;
END;
$$;

-- Starts auditing a table. Call it in the migration that creates the table.
CREATE FUNCTION audit.track(target REGCLASS, VARIADIC hidden_columns TEXT[] DEFAULT '{}') RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    args TEXT := (SELECT coalesce(string_agg(quote_literal(c), ', '), '') FROM unnest(hidden_columns) c);
BEGIN
    EXECUTE format('DROP TRIGGER IF EXISTS audit_write ON %s', target);
    EXECUTE format('DROP TRIGGER IF EXISTS audit_update ON %s', target);
    EXECUTE format(
        'CREATE TRIGGER audit_write AFTER INSERT OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION audit.capture(%s)',
        target, args);
    EXECUTE format(
        'CREATE TRIGGER audit_update AFTER UPDATE ON %s FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION audit.capture(%s)',
        target, args);
END;
$$;

-- Catalog
SELECT audit.track('public."models"');
SELECT audit.track('public."models-images"');
SELECT audit.track('public."sections"');
SELECT audit.track('public."informations"');
SELECT audit.track('public."alterations"');
SELECT audit.track('public."extras"');
SELECT audit.track('public."_alterations-sections"');
SELECT audit.track('public."_alterations-informations"');
SELECT audit.track('public."_informations-extras"');
-- Orders
SELECT audit.track('public."orders"');
SELECT audit.track('public."order-items"');
SELECT audit.track('public."custom-order-items"');
SELECT audit.track('public."order-item-sections"');
SELECT audit.track('public."order-item-alterations"');
SELECT audit.track('public."order-item-alteration-informations"');
SELECT audit.track('public."order-status-histories"');
SELECT audit.track('public."_user-rejected-orders"');
SELECT audit.track('public."_courier-rejected-orders"');
SELECT audit.track('public."_return-courier-rejected-orders"');
SELECT audit.track('public."chats"', 'content');
-- Users and money
SELECT audit.track('public."users"', 'loginToken');
SELECT audit.track('public."addresses"');
SELECT audit.track('public."worker-coverages"');
SELECT audit.track('public."transactions"');
SELECT audit.track('public."payout-requests"');
SELECT audit.track('public."platform-settings"');
-- Locations
SELECT audit.track('public."cities"');
SELECT audit.track('public."districts"', 'boundaries');
SELECT audit.track('public."service-waitlist-entries"');
-- Staff
SELECT audit.track('public."StaffAccount"', 'passwordHash');
SELECT audit.track('public."StaffRole"');
SELECT audit.track('public."StaffAccountRole"');

-- The system role is not editable in the admin, so grant it the new permission here.
UPDATE "StaffRole"
SET "permissions" = "permissions" || ARRAY['audit_logs.read']
WHERE "isSystem" = true AND NOT ('audit_logs.read' = ANY("permissions"));
