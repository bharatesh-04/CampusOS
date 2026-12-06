CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE SCHEMA IF NOT EXISTS campusos;

-- Application-generated UUIDv7 values are preferred. This database function also
-- provides monotonic-time-compatible UUIDv7 values for migrations and SQL tools.
CREATE OR REPLACE FUNCTION campusos.uuid_v7()
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
AS $$
DECLARE
    millis bigint;
    timestamp_bytes bytea;
    result bytea;
BEGIN
    millis := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint;
    timestamp_bytes := decode(lpad(to_hex(millis), 12, '0'), 'hex');
    result := timestamp_bytes || gen_random_bytes(10);
    result := set_byte(result, 6, (get_byte(result, 6) & 15) | 112);
    result := set_byte(result, 8, (get_byte(result, 8) & 63) | 128);
    RETURN encode(result, 'hex')::uuid;
END;
$$;
