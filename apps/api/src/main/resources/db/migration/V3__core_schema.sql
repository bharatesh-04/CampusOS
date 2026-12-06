CREATE TABLE tenants (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    code varchar(64) NOT NULL UNIQUE,
    name varchar(200) NOT NULL,
    timezone varchar(64) NOT NULL DEFAULT 'UTC',
    status varchar(32) NOT NULL DEFAULT 'ACTIVE',
    locale varchar(16) NOT NULL DEFAULT 'en',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT tenants_status_check CHECK (status IN ('ACTIVE', 'SUSPENDED'))
);

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    email varchar(320) NOT NULL,
    display_name varchar(200) NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'ACTIVE',
    email_verified_at timestamptz,
    last_login_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, email),
    CONSTRAINT users_status_check CHECK (status IN ('ACTIVE', 'INVITED', 'LOCKED', 'DISABLED'))
);

CREATE TABLE departments (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    code varchar(32) NOT NULL,
    name varchar(200) NOT NULL,
    head_user_id uuid REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE programs (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    code varchar(32) NOT NULL,
    name varchar(200) NOT NULL,
    degree_level varchar(32) NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'ACTIVE',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE academic_years (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    code varchar(32) NOT NULL,
    name varchar(120) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code),
    CONSTRAINT academic_year_dates_check CHECK (ends_on > starts_on)
);

CREATE TABLE terms (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    academic_year_id uuid NOT NULL REFERENCES academic_years(id),
    code varchar(32) NOT NULL,
    name varchar(120) NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    enrollment_opens_at timestamptz,
    enrollment_closes_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, academic_year_id, code),
    CONSTRAINT term_dates_check CHECK (ends_on > starts_on)
);

CREATE TABLE guardians (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid REFERENCES users(id),
    display_name varchar(200) NOT NULL,
    phone varchar(32),
    email varchar(320),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE students (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    program_id uuid NOT NULL REFERENCES programs(id),
    admission_term_id uuid NOT NULL REFERENCES terms(id),
    roll_number varchar(64) NOT NULL,
    admission_status varchar(32) NOT NULL DEFAULT 'ACTIVE',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, roll_number),
    CONSTRAINT student_admission_status_check CHECK (
        admission_status IN ('ACTIVE', 'LEAVE', 'GRADUATED', 'WITHDRAWN')
    )
);

CREATE TABLE student_guardians (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    student_id uuid NOT NULL REFERENCES students(id),
    guardian_id uuid NOT NULL REFERENCES guardians(id),
    relationship varchar(32) NOT NULL,
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, student_id, guardian_id)
);

CREATE TABLE faculty (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    employee_number varchar(64) NOT NULL,
    designation varchar(120),
    workload_limit numeric(5,2) NOT NULL DEFAULT 18,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, employee_number)
);

CREATE TABLE staff (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    user_id uuid NOT NULL REFERENCES users(id),
    department_id uuid REFERENCES departments(id),
    employee_number varchar(64) NOT NULL,
    role_title varchar(120),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, employee_number)
);

CREATE TABLE courses (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    department_id uuid NOT NULL REFERENCES departments(id),
    code varchar(32) NOT NULL,
    title varchar(200) NOT NULL,
    credits numeric(4,2) NOT NULL,
    level varchar(32),
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE course_prerequisites (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    course_id uuid NOT NULL REFERENCES courses(id),
    prerequisite_course_id uuid NOT NULL REFERENCES courses(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, course_id, prerequisite_course_id),
    CONSTRAINT course_prerequisite_distinct_check CHECK (course_id <> prerequisite_course_id)
);

CREATE TABLE course_offerings (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    course_id uuid NOT NULL REFERENCES courses(id),
    term_id uuid NOT NULL REFERENCES terms(id),
    capacity integer NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'PLANNED',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT offering_capacity_check CHECK (capacity > 0)
);

CREATE TABLE sections (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    course_offering_id uuid NOT NULL REFERENCES course_offerings(id),
    code varchar(32) NOT NULL,
    capacity integer NOT NULL,
    faculty_id uuid REFERENCES faculty(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, course_offering_id, code),
    CONSTRAINT section_capacity_check CHECK (capacity > 0)
);

CREATE TABLE enrollments (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    student_id uuid NOT NULL REFERENCES students(id),
    section_id uuid NOT NULL REFERENCES sections(id),
    status varchar(32) NOT NULL DEFAULT 'ENROLLED',
    enrolled_at timestamptz NOT NULL DEFAULT now(),
    dropped_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, student_id, section_id),
    CONSTRAINT enrollment_status_check CHECK (
        status IN ('ENROLLED', 'DROPPED', 'WAITLISTED', 'COMPLETED')
    )
);

CREATE TABLE enrollment_waitlists (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    student_id uuid NOT NULL REFERENCES students(id),
    section_id uuid NOT NULL REFERENCES sections(id),
    position integer NOT NULL,
    joined_at timestamptz NOT NULL DEFAULT now(),
    promoted_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, student_id, section_id),
    CONSTRAINT waitlist_position_check CHECK (position > 0)
);

CREATE TABLE buildings (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    code varchar(32) NOT NULL,
    name varchar(200) NOT NULL,
    address text,
    latitude numeric(9,6),
    longitude numeric(9,6),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE rooms (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    building_id uuid NOT NULL REFERENCES buildings(id),
    code varchar(32) NOT NULL,
    name varchar(200) NOT NULL,
    room_type varchar(32) NOT NULL,
    capacity integer NOT NULL,
    floor integer,
    status varchar(32) NOT NULL DEFAULT 'ACTIVE',
    features jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, building_id, code),
    CONSTRAINT room_capacity_check CHECK (capacity > 0),
    CONSTRAINT room_type_check CHECK (room_type IN ('CLASSROOM', 'LAB', 'AUDITORIUM', 'MEETING', 'OTHER')),
    CONSTRAINT room_status_check CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'INACTIVE'))
);

CREATE TABLE equipment (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid REFERENCES rooms(id),
    asset_tag varchar(64) NOT NULL,
    name varchar(200) NOT NULL,
    category varchar(64) NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'AVAILABLE',
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, asset_tag)
);

CREATE TABLE maintenance_tickets (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid REFERENCES rooms(id),
    equipment_id uuid REFERENCES equipment(id),
    reported_by uuid NOT NULL REFERENCES users(id),
    assigned_to uuid REFERENCES users(id),
    title varchar(200) NOT NULL,
    description text,
    status varchar(32) NOT NULL DEFAULT 'OPEN',
    priority varchar(32) NOT NULL DEFAULT 'MEDIUM',
    opened_at timestamptz NOT NULL DEFAULT now(),
    resolved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT maintenance_target_check CHECK (room_id IS NOT NULL OR equipment_id IS NOT NULL)
);

CREATE TABLE bookings (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid NOT NULL REFERENCES rooms(id),
    requester_id uuid NOT NULL REFERENCES users(id),
    title varchar(200) NOT NULL,
    purpose text,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    status varchar(32) NOT NULL DEFAULT 'PENDING',
    priority integer NOT NULL DEFAULT 100,
    checked_in_at timestamptz,
    cancelled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT booking_time_check CHECK (ends_at > starts_at),
    CONSTRAINT booking_status_check CHECK (
        status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW')
    )
);

CREATE TABLE booking_participants (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    booking_id uuid NOT NULL REFERENCES bookings(id),
    user_id uuid NOT NULL REFERENCES users(id),
    response varchar(32) NOT NULL DEFAULT 'INVITED',
    checked_in_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, booking_id, user_id)
);

CREATE TABLE recurring_rules (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    booking_id uuid NOT NULL REFERENCES bookings(id),
    rrule text NOT NULL,
    dtstart timestamptz NOT NULL,
    until_at timestamptz,
    timezone varchar(64) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE waitlist_entries (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    room_id uuid NOT NULL REFERENCES rooms(id),
    requester_id uuid NOT NULL REFERENCES users(id),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    position integer NOT NULL,
    promoted_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT waitlist_time_check CHECK (ends_at > starts_at),
    CONSTRAINT waitlist_position_check CHECK (position > 0)
);

CREATE TABLE equipment_loans (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    equipment_id uuid NOT NULL REFERENCES equipment(id),
    borrower_id uuid NOT NULL REFERENCES users(id),
    issued_by uuid NOT NULL REFERENCES users(id),
    returned_to uuid REFERENCES users(id),
    issued_at timestamptz NOT NULL DEFAULT now(),
    due_at timestamptz NOT NULL,
    returned_at timestamptz,
    status varchar(32) NOT NULL DEFAULT 'ISSUED',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE events (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    organizer_id uuid NOT NULL REFERENCES users(id),
    title varchar(200) NOT NULL,
    description text,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    room_id uuid REFERENCES rooms(id),
    capacity integer,
    status varchar(32) NOT NULL DEFAULT 'DRAFT',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT event_time_check CHECK (ends_at > starts_at),
    CONSTRAINT event_capacity_check CHECK (capacity IS NULL OR capacity > 0)
);

CREATE TABLE event_registrations (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    event_id uuid NOT NULL REFERENCES events(id),
    user_id uuid NOT NULL REFERENCES users(id),
    status varchar(32) NOT NULL DEFAULT 'REGISTERED',
    checked_in_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, event_id, user_id)
);

CREATE TABLE attendance_sessions (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    section_id uuid REFERENCES sections(id),
    event_id uuid REFERENCES events(id),
    title varchar(200) NOT NULL,
    session_at timestamptz NOT NULL,
    opens_at timestamptz,
    closes_at timestamptz,
    created_by uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT attendance_target_check CHECK (section_id IS NOT NULL OR event_id IS NOT NULL)
);

CREATE TABLE attendance_records (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    session_id uuid NOT NULL REFERENCES attendance_sessions(id),
    student_id uuid NOT NULL REFERENCES students(id),
    status varchar(32) NOT NULL,
    marked_by uuid REFERENCES users(id),
    marked_at timestamptz NOT NULL DEFAULT now(),
    notes varchar(500),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, session_id, student_id),
    CONSTRAINT attendance_status_check CHECK (
        status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED')
    )
);

CREATE TABLE assessments (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    section_id uuid NOT NULL REFERENCES sections(id),
    title varchar(200) NOT NULL,
    assessment_type varchar(32) NOT NULL,
    max_marks numeric(8,2) NOT NULL,
    weight numeric(5,2) NOT NULL,
    due_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT assessment_marks_check CHECK (max_marks > 0),
    CONSTRAINT assessment_weight_check CHECK (weight >= 0)
);

CREATE TABLE grades (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    assessment_id uuid NOT NULL REFERENCES assessments(id),
    student_id uuid NOT NULL REFERENCES students(id),
    marks numeric(8,2) NOT NULL,
    letter_grade varchar(8),
    grade_points numeric(4,2),
    status varchar(32) NOT NULL DEFAULT 'DRAFT',
    moderated_by uuid REFERENCES users(id),
    moderated_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, assessment_id, student_id),
    CONSTRAINT grade_marks_check CHECK (marks >= 0),
    CONSTRAINT grade_status_check CHECK (
        status IN ('DRAFT', 'SUBMITTED', 'MODERATED', 'LOCKED')
    )
);

CREATE TABLE grading_schemes (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    name varchar(120) NOT NULL,
    rules jsonb NOT NULL,
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE announcements (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    author_id uuid NOT NULL REFERENCES users(id),
    title varchar(200) NOT NULL,
    body text NOT NULL,
    audience jsonb NOT NULL DEFAULT '{}'::jsonb,
    published_at timestamptz,
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    recipient_id uuid NOT NULL REFERENCES users(id),
    type varchar(64) NOT NULL,
    title varchar(200) NOT NULL,
    body text,
    data jsonb NOT NULL DEFAULT '{}'::jsonb,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0
);

CREATE TABLE files (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    owner_id uuid NOT NULL REFERENCES users(id),
    storage_key varchar(1024) NOT NULL,
    original_name varchar(500) NOT NULL,
    content_type varchar(255) NOT NULL,
    byte_size bigint NOT NULL,
    checksum_sha256 varchar(64),
    virus_status varchar(32) NOT NULL DEFAULT 'PENDING',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT file_size_check CHECK (byte_size >= 0)
);

CREATE TABLE audit_log (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    actor_id uuid REFERENCES users(id),
    action varchar(128) NOT NULL,
    entity_type varchar(128) NOT NULL,
    entity_id uuid,
    before_data jsonb,
    after_data jsonb,
    correlation_id varchar(128),
    occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE outbox_events (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    aggregate_type varchar(128) NOT NULL,
    aggregate_id uuid NOT NULL,
    event_type varchar(128) NOT NULL,
    payload jsonb NOT NULL,
    available_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    attempts integer NOT NULL DEFAULT 0,
    last_error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT outbox_attempts_check CHECK (attempts >= 0)
);
