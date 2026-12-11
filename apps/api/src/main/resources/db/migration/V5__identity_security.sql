ALTER TABLE users
    ADD COLUMN password_hash varchar(255),
    ADD COLUMN totp_secret_encrypted varchar(255),
    ADD COLUMN totp_enabled boolean NOT NULL DEFAULT false,
    ADD COLUMN failed_login_count integer NOT NULL DEFAULT 0,
    ADD COLUMN locked_until timestamptz;

CREATE TABLE roles (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    code varchar(64) NOT NULL,
    name varchar(120) NOT NULL,
    description varchar(500),
    system_role boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE permissions (
    id uuid NOT NULL UNIQUE DEFAULT campusos.uuid_v7(),
    code varchar(128) PRIMARY KEY,
    name varchar(160) NOT NULL,
    description varchar(500)
);

CREATE TABLE role_permissions (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    role_id uuid NOT NULL REFERENCES roles(id),
    permission_code varchar(128) NOT NULL REFERENCES permissions(code),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, role_id, permission_code)
);

CREATE TABLE role_assignments (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    role_id uuid NOT NULL REFERENCES roles(id),
    assigned_by uuid REFERENCES users(id),
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, user_id, role_id)
);

CREATE TABLE refresh_tokens (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    token_hash varchar(64) NOT NULL UNIQUE,
    family_id uuid NOT NULL,
    device_name varchar(200),
    ip_address inet,
    user_agent varchar(500),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    replaced_by uuid REFERENCES refresh_tokens(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE login_attempts (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid REFERENCES tenants(id),
    email varchar(320) NOT NULL,
    ip_address inet,
    succeeded boolean NOT NULL,
    attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE verification_tokens (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    token_hash varchar(64) NOT NULL UNIQUE,
    token_type varchar(32) NOT NULL,
    expires_at timestamptz NOT NULL,
    consumed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT verification_token_type_check CHECK (
        token_type IN ('EMAIL_VERIFY', 'PASSWORD_RESET')
    )
);

CREATE TABLE user_consents (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    consent_type varchar(64) NOT NULL,
    granted boolean NOT NULL,
    granted_at timestamptz NOT NULL DEFAULT now(),
    withdrawn_at timestamptz,
    policy_version varchar(32) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

INSERT INTO permissions (code, name, description) VALUES
    ('PLATFORM.TENANTS.MANAGE', 'Manage tenants', 'Create and manage institution tenants'),
    ('IDENTITY.USERS.MANAGE', 'Manage users', 'Create and manage users'),
    ('IDENTITY.ROLES.MANAGE', 'Manage roles', 'Create roles and assign permissions'),
    ('ACADEMICS.MANAGE', 'Manage academics', 'Manage programs, courses, sections and enrollments'),
    ('PEOPLE.STUDENTS.READ', 'Read students', 'Read student profiles'),
    ('PEOPLE.FACULTY.READ', 'Read faculty', 'Read faculty profiles'),
    ('FACILITIES.MANAGE', 'Manage facilities', 'Manage buildings, rooms and equipment'),
    ('BOOKINGS.CREATE', 'Create bookings', 'Create room bookings'),
    ('BOOKINGS.APPROVE', 'Approve bookings', 'Approve or reject room bookings'),
    ('ATTENDANCE.MANAGE', 'Manage attendance', 'Mark and moderate attendance'),
    ('GRADES.MANAGE', 'Manage grades', 'Enter and moderate grades'),
    ('REPORTS.READ', 'Read reports', 'Read role-authorized reports'),
    ('AUDIT.READ', 'Read audit', 'Search immutable audit records');

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON roles
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON role_permissions
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON role_assignments
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON refresh_tokens
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON verification_tokens
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON user_consents
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE INDEX role_assignments_user_idx
    ON role_assignments (tenant_id, user_id) WHERE deleted_at IS NULL;
CREATE INDEX role_permissions_role_idx
    ON role_permissions (tenant_id, role_id);
CREATE INDEX refresh_tokens_user_active_idx
    ON refresh_tokens (tenant_id, user_id, expires_at)
    WHERE revoked_at IS NULL;
CREATE INDEX login_attempts_tenant_email_idx
    ON login_attempts (tenant_id, email, attempted_at DESC);

ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON login_attempts
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());
