CREATE UNIQUE INDEX users_tenant_email_ci_idx
    ON users (tenant_id, lower(email));

CREATE TABLE signup_requests (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    requested_role varchar(32) NOT NULL,
    status varchar(16) NOT NULL DEFAULT 'PENDING',
    reviewed_by uuid REFERENCES users(id),
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT signup_requests_role_check CHECK (
        requested_role IN ('STUDENT', 'FACULTY', 'STAFF', 'GUARDIAN', 'ALUMNI')
    ),
    CONSTRAINT signup_requests_status_check CHECK (
        status IN ('PENDING', 'APPROVED', 'REJECTED')
    ),
    UNIQUE (tenant_id, user_id)
);

ALTER TABLE signup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE signup_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON signup_requests
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE INDEX signup_requests_pending_idx
    ON signup_requests (tenant_id, created_at)
    WHERE status = 'PENDING';
