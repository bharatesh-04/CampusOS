CREATE OR REPLACE FUNCTION campusos.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(current_setting('campusos.tenant_id', true), '')::uuid
$$;

-- Applies the tenant context policy to every tenant-owned table in public.
DO $$
DECLARE
    tenant_table record;
BEGIN
    FOR tenant_table IN
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
          AND table_name <> 'tenants'
          AND table_name <> 'flyway_schema_history'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tenant_table.table_name);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tenant_table.table_name);
        EXECUTE format(
            'CREATE POLICY campusos_tenant_isolation ON public.%I
             USING (tenant_id = campusos.current_tenant_id())
             WITH CHECK (tenant_id = campusos.current_tenant_id())',
            tenant_table.table_name
        );
    END LOOP;
END;
$$;

ALTER TABLE bookings
    ADD CONSTRAINT bookings_room_no_overlap
    EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status IN ('CONFIRMED', 'PENDING'));

-- User lookup and notification patterns
CREATE INDEX users_tenant_email_idx ON users (tenant_id, email) WHERE deleted_at IS NULL;
CREATE INDEX notifications_recipient_unread_idx
    ON notifications (tenant_id, recipient_id, created_at DESC)
    WHERE read_at IS NULL AND deleted_at IS NULL;

-- Academic list and enrollment patterns
CREATE INDEX students_tenant_program_idx ON students (tenant_id, program_id) WHERE deleted_at IS NULL;
CREATE INDEX enrollments_section_status_idx
    ON enrollments (tenant_id, section_id, status) WHERE deleted_at IS NULL;
CREATE INDEX attendance_student_session_idx
    ON attendance_records (tenant_id, student_id, session_id);
CREATE INDEX grades_student_assessment_idx
    ON grades (tenant_id, student_id, assessment_id);

-- Facility availability and maintenance patterns
CREATE INDEX rooms_building_status_idx
    ON rooms (tenant_id, building_id, status) WHERE deleted_at IS NULL;
CREATE INDEX equipment_tenant_status_idx
    ON equipment (tenant_id, status) WHERE deleted_at IS NULL;
CREATE INDEX maintenance_tenant_status_idx
    ON maintenance_tickets (tenant_id, status, opened_at DESC);
CREATE INDEX bookings_room_time_idx
    ON bookings (tenant_id, room_id, starts_at, ends_at)
    WHERE deleted_at IS NULL;
CREATE INDEX waitlist_room_time_idx
    ON waitlist_entries (tenant_id, room_id, starts_at, ends_at)
    WHERE promoted_at IS NULL AND deleted_at IS NULL;

-- Event, communication, audit, and reliable-outbox patterns
CREATE INDEX events_tenant_time_idx
    ON events (tenant_id, starts_at, ends_at) WHERE deleted_at IS NULL;
CREATE INDEX announcements_tenant_published_idx
    ON announcements (tenant_id, published_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX audit_tenant_entity_idx
    ON audit_log (tenant_id, entity_type, entity_id, occurred_at DESC);
CREATE INDEX outbox_pending_idx
    ON outbox_events (tenant_id, available_at)
    WHERE published_at IS NULL;

-- Full-text and trigram search foundations
CREATE INDEX users_display_name_trgm_idx ON users USING gin (display_name gin_trgm_ops);
CREATE INDEX courses_title_trgm_idx ON courses USING gin (title gin_trgm_ops);
CREATE INDEX rooms_name_trgm_idx ON rooms USING gin (name gin_trgm_ops);
