CREATE TABLE maintenance_blocks (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid REFERENCES rooms(id),
    equipment_id uuid REFERENCES equipment(id),
    title varchar(200) NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT maintenance_block_target_check CHECK (room_id IS NOT NULL OR equipment_id IS NOT NULL),
    CONSTRAINT maintenance_block_time_check CHECK (ends_at > starts_at)
);

ALTER TABLE maintenance_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_blocks FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON maintenance_blocks
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE equipment_loans
    ADD CONSTRAINT equipment_loans_status_check
    CHECK (status IN ('ISSUED', 'RETURNED', 'OVERDUE', 'LOST')),
    ADD CONSTRAINT equipment_loans_due_check CHECK (due_at >= issued_at);

CREATE TABLE booking_rules (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid REFERENCES rooms(id),
    name varchar(120) NOT NULL,
    approval_required boolean NOT NULL DEFAULT true,
    max_duration_minutes integer,
    advance_days integer,
    priority integer NOT NULL DEFAULT 100,
    enabled boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT booking_rule_duration_check CHECK (max_duration_minutes IS NULL OR max_duration_minutes > 0),
    CONSTRAINT booking_rule_advance_check CHECK (advance_days IS NULL OR advance_days >= 0)
);

ALTER TABLE booking_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_rules FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON booking_rules
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE idempotency_keys (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    actor_id uuid NOT NULL REFERENCES users(id),
    operation varchar(128) NOT NULL,
    key varchar(128) NOT NULL,
    request_hash varchar(64) NOT NULL,
    response_status integer NOT NULL,
    response_body jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    UNIQUE (tenant_id, operation, key)
);

ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON idempotency_keys
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE outbox_events ADD COLUMN IF NOT EXISTS idempotency_key varchar(128);

CREATE INDEX buildings_tenant_name_idx
    ON buildings (tenant_id, name) WHERE deleted_at IS NULL;
CREATE INDEX maintenance_blocks_room_time_idx
    ON maintenance_blocks (tenant_id, room_id, starts_at, ends_at)
    WHERE deleted_at IS NULL;
CREATE INDEX maintenance_blocks_equipment_time_idx
    ON maintenance_blocks (tenant_id, equipment_id, starts_at, ends_at)
    WHERE deleted_at IS NULL;
CREATE INDEX equipment_loans_borrower_status_idx
    ON equipment_loans (tenant_id, borrower_id, status, due_at);
CREATE INDEX equipment_loans_overdue_idx
    ON equipment_loans (tenant_id, due_at)
    WHERE status = 'ISSUED' AND returned_at IS NULL;
CREATE INDEX booking_rules_room_enabled_idx
    ON booking_rules (tenant_id, room_id, enabled) WHERE deleted_at IS NULL;
