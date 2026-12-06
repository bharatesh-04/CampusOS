ALTER TABLE events
    ADD CONSTRAINT event_status_check
    CHECK (status IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED')),
    ADD CONSTRAINT event_capacity_positive_check
    CHECK (capacity IS NULL OR capacity > 0);

ALTER TABLE event_registrations
    ADD CONSTRAINT event_registration_status_check
    CHECK (status IN ('REGISTERED', 'WAITLISTED', 'CANCELLED', 'ATTENDED'));

CREATE TABLE timetable_slots (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    term_id uuid NOT NULL REFERENCES terms(id),
    section_id uuid NOT NULL REFERENCES sections(id),
    room_id uuid NOT NULL REFERENCES rooms(id),
    faculty_id uuid NOT NULL REFERENCES faculty(id),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'DRAFT',
    conflict_explanation text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT timetable_slot_time_check CHECK (ends_at > starts_at),
    CONSTRAINT timetable_slot_status_check CHECK (status IN ('DRAFT', 'PUBLISHED', 'CANCELLED'))
);

ALTER TABLE timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_slots FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON timetable_slots
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE timetable_slots
    ADD CONSTRAINT timetable_room_no_overlap
    EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status IN ('DRAFT', 'PUBLISHED'));

ALTER TABLE timetable_slots
    ADD CONSTRAINT timetable_faculty_no_overlap
    EXCLUDE USING gist (
        faculty_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status IN ('DRAFT', 'PUBLISHED'));

ALTER TABLE timetable_slots
    ADD CONSTRAINT timetable_section_no_overlap
    EXCLUDE USING gist (
        section_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status IN ('DRAFT', 'PUBLISHED'));

CREATE TABLE student_gpa_snapshots (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    student_id uuid NOT NULL REFERENCES students(id),
    term_id uuid REFERENCES terms(id),
    gpa numeric(4,2),
    cgpa numeric(4,2),
    total_credits numeric(6,2),
    calculated_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, student_id, term_id)
);

ALTER TABLE student_gpa_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_gpa_snapshots FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON student_gpa_snapshots
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE INDEX events_registration_capacity_idx
    ON event_registrations (tenant_id, event_id, status);
CREATE INDEX attendance_sessions_section_idx
    ON attendance_sessions (tenant_id, section_id, session_at);
CREATE INDEX attendance_records_status_idx
    ON attendance_records (tenant_id, session_id, status);
CREATE INDEX assessments_section_idx
    ON assessments (tenant_id, section_id, due_at);
CREATE INDEX grades_assessment_status_idx
    ON grades (tenant_id, assessment_id, status);
CREATE INDEX timetable_term_slot_idx
    ON timetable_slots (tenant_id, term_id, starts_at, ends_at)
    WHERE deleted_at IS NULL;
