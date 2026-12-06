-- Notifications, reporting, search, and webhooks.
CREATE TABLE notification_preferences (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    channel varchar(32) NOT NULL,
    enabled boolean NOT NULL DEFAULT true,
    quiet_hours_start time,
    quiet_hours_end time,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, user_id, channel),
    CONSTRAINT notification_channel_check CHECK (channel IN ('IN_APP', 'EMAIL', 'PUSH'))
);

CREATE TABLE report_jobs (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    requester_id uuid NOT NULL REFERENCES users(id),
    report_type varchar(64) NOT NULL,
    format varchar(16) NOT NULL,
    parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
    status varchar(32) NOT NULL DEFAULT 'QUEUED',
    file_id uuid REFERENCES files(id),
    error_message text,
    started_at timestamptz,
    finished_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT report_format_check CHECK (format IN ('CSV', 'XLSX', 'PDF')),
    CONSTRAINT report_status_check CHECK (
        status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED')
    )
);

CREATE TABLE webhook_endpoints (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    name varchar(120) NOT NULL,
    url text NOT NULL,
    secret_hash varchar(64) NOT NULL,
    secret_encrypted text,
    events jsonb NOT NULL DEFAULT '[]'::jsonb,
    enabled boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE webhook_deliveries (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    endpoint_id uuid NOT NULL REFERENCES webhook_endpoints(id),
    event_type varchar(128) NOT NULL,
    payload jsonb NOT NULL,
    attempts integer NOT NULL DEFAULT 0,
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    delivered_at timestamptz,
    last_status integer,
    last_error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT webhook_attempt_check CHECK (attempts >= 0)
);

CREATE TABLE global_search_documents (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    entity_type varchar(64) NOT NULL,
    entity_id uuid NOT NULL,
    title varchar(500) NOT NULL,
    subtitle varchar(500),
    search_text text NOT NULL,
    search_vector tsvector,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, entity_type, entity_id)
);

CREATE INDEX notification_preferences_user_idx
    ON notification_preferences (tenant_id, user_id) WHERE deleted_at IS NULL;
CREATE INDEX report_jobs_tenant_status_idx
    ON report_jobs (tenant_id, status, created_at DESC);
CREATE INDEX webhook_deliveries_pending_idx
    ON webhook_deliveries (tenant_id, next_attempt_at)
    WHERE delivered_at IS NULL;
CREATE INDEX global_search_vector_idx
    ON global_search_documents USING gin (search_vector);
CREATE INDEX global_search_trgm_idx
    ON global_search_documents USING gin (title gin_trgm_ops);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON notification_preferences
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE report_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON report_jobs
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoints FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON webhook_endpoints
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON webhook_deliveries
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE global_search_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_search_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON global_search_documents
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE shedlock (
    name varchar(64) PRIMARY KEY,
    lock_until timestamptz NOT NULL,
    locked_at timestamptz NOT NULL,
    locked_by varchar(255) NOT NULL
);

CREATE OR REPLACE FUNCTION campusos.refresh_search_vector()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.search_vector :=
        setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(NEW.subtitle, '')), 'B') ||
        setweight(to_tsvector('simple', coalesce(NEW.search_text, '')), 'C');
    RETURN NEW;
END;
$$;

CREATE TRIGGER global_search_documents_vector
BEFORE INSERT OR UPDATE OF title, subtitle, search_text
ON global_search_documents
FOR EACH ROW EXECUTE FUNCTION campusos.refresh_search_vector();
