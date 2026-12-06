-- Library and transport resources.
CREATE TABLE library_books (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    accession_number varchar(80) NOT NULL,
    title varchar(200) NOT NULL,
    author varchar(200) NOT NULL,
    isbn varchar(32),
    category varchar(120),
    shelf_location varchar(80),
    total_copies integer NOT NULL DEFAULT 1,
    available_copies integer NOT NULL DEFAULT 1,
    status varchar(30) NOT NULL DEFAULT 'AVAILABLE',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, accession_number),
    CONSTRAINT library_book_copies_check CHECK (
        total_copies >= 0 AND available_copies >= 0 AND available_copies <= total_copies
    ),
    CONSTRAINT library_book_status_check CHECK (
        status IN ('AVAILABLE', 'ISSUE_ONLY', 'UNAVAILABLE')
    )
);

ALTER TABLE library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_books FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON library_books
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE library_loans (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    book_id uuid NOT NULL REFERENCES library_books(id),
    borrower_id uuid REFERENCES users(id),
    issued_at timestamptz NOT NULL DEFAULT now(),
    due_at timestamptz NOT NULL,
    returned_at timestamptz,
    status varchar(30) NOT NULL DEFAULT 'ISSUED',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT library_loan_status_check CHECK (
        status IN ('ISSUED', 'RETURNED', 'OVERDUE', 'LOST')
    ),
    CONSTRAINT library_loan_due_check CHECK (due_at >= issued_at)
);

ALTER TABLE library_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_loans FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON library_loans
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE transport_routes (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    code varchar(40) NOT NULL,
    name varchar(160) NOT NULL,
    start_point varchar(160),
    end_point varchar(160),
    status varchar(30) NOT NULL DEFAULT 'ACTIVE',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code),
    CONSTRAINT transport_route_status_check CHECK (status IN ('ACTIVE', 'INACTIVE'))
);

ALTER TABLE transport_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_routes FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON transport_routes
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE buses (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    bus_number varchar(40) NOT NULL,
    route_id uuid REFERENCES transport_routes(id),
    registration_number varchar(40),
    driver_name varchar(160),
    capacity integer NOT NULL,
    status varchar(30) NOT NULL DEFAULT 'IN_SERVICE',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, bus_number),
    CONSTRAINT bus_capacity_check CHECK (capacity > 0),
    CONSTRAINT bus_status_check CHECK (
        status IN ('IN_SERVICE', 'MAINTENANCE', 'OUT_OF_SERVICE')
    )
);

ALTER TABLE buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE buses FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON buses
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE TABLE bus_trips (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    bus_id uuid NOT NULL REFERENCES buses(id),
    route_id uuid NOT NULL REFERENCES transport_routes(id),
    driver_name varchar(160),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz,
    status varchar(30) NOT NULL DEFAULT 'SCHEDULED',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT bus_trip_status_check CHECK (
        status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')
    )
);

ALTER TABLE bus_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE bus_trips FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON bus_trips
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE INDEX library_books_tenant_title_idx
    ON library_books (tenant_id, title) WHERE deleted_at IS NULL;
CREATE INDEX library_loans_borrower_status_idx
    ON library_loans (tenant_id, borrower_id, status, due_at);
CREATE INDEX buses_tenant_status_idx
    ON buses (tenant_id, status) WHERE deleted_at IS NULL;
CREATE INDEX bus_trips_tenant_start_idx
    ON bus_trips (tenant_id, starts_at, status) WHERE deleted_at IS NULL;
