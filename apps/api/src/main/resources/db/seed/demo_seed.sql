DO $$
BEGIN
    IF coalesce(current_setting('campusos.seed_demo', true), '') <> 'true' THEN
        RAISE EXCEPTION 'Demo seed refused: set campusos.seed_demo=true for an explicit demo database';
    END IF;
END;
$$;

SELECT set_config('campusos.tenant_id',
    '00000000-0000-7000-8000-000000000001',
    false);

INSERT INTO tenants (id, code, name, timezone, status, locale)
VALUES (
    '00000000-0000-7000-8000-000000000001',
    'DEMO',
    'CampusOS Demo University',
    'Asia/Kolkata',
    'ACTIVE',
    'en'
) ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    timezone = EXCLUDED.timezone,
    updated_at = now();

INSERT INTO departments (id, tenant_id, code, name)
SELECT
    ('00000000-0000-7000-8000-' || lpad(i::text, 12, '0'))::uuid,
    '00000000-0000-7000-8000-000000000001',
    'DEPT' || lpad(i::text, 2, '0'),
    'Department ' || i
FROM generate_series(1, 8) AS i
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO users (id, tenant_id, email, display_name)
SELECT
    md5('campusos-user-' || i)::uuid,
    '00000000-0000-7000-8000-000000000001',
    'user' || i || '@demo.campusos.local',
    'Campus User ' || i
FROM generate_series(1, 540) AS i
ON CONFLICT (tenant_id, email) DO NOTHING;

INSERT INTO roles (id, tenant_id, code, name, system_role)
VALUES (
    '00000000-0000-7000-8000-000000000021',
    '00000000-0000-7000-8000-000000000001',
    'SUPER_ADMIN',
    'Super Administrator',
    true
) ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO role_permissions (tenant_id, role_id, permission_code)
SELECT
    '00000000-0000-7000-8000-000000000001',
    '00000000-0000-7000-8000-000000000021',
    code
FROM permissions
ON CONFLICT (tenant_id, role_id, permission_code) DO NOTHING;

INSERT INTO role_assignments (
    tenant_id,
    user_id,
    role_id,
    assigned_by
)
VALUES (
    '00000000-0000-7000-8000-000000000001',
    md5('campusos-user-1')::uuid,
    '00000000-0000-7000-8000-000000000021',
    md5('campusos-user-1')::uuid
) ON CONFLICT (tenant_id, user_id, role_id) DO NOTHING;

INSERT INTO academic_years (id, tenant_id, code, name, starts_on, ends_on)
VALUES (
    '00000000-0000-7000-8000-000000000011',
    '00000000-0000-7000-8000-000000000001',
    'AY2026',
    'Academic Year 2026-27',
    '2026-07-01',
    '2027-06-30'
) ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO terms (id, tenant_id, academic_year_id, code, name, starts_on, ends_on)
VALUES (
    '00000000-0000-7000-8000-000000000012',
    '00000000-0000-7000-8000-000000000001',
    '00000000-0000-7000-8000-000000000011',
    '2026-FALL',
    'Fall 2026',
    '2026-07-15',
    '2026-12-15'
) ON CONFLICT (tenant_id, academic_year_id, code) DO NOTHING;

INSERT INTO programs (id, tenant_id, department_id, code, name, degree_level)
SELECT
    ('00000000-0000-7000-8000-' || lpad((100 + i)::text, 12, '0'))::uuid,
    '00000000-0000-7000-8000-000000000001',
    ('00000000-0000-7000-8000-' || lpad(i::text, 12, '0'))::uuid,
    'PROG' || lpad(i::text, 2, '0'),
    'Program ' || i,
    'UNDERGRADUATE'
FROM generate_series(1, 8) AS i
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO faculty (id, tenant_id, user_id, department_id, employee_number, designation)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    md5('campusos-user-' || i)::uuid,
    ('00000000-0000-7000-8000-' || lpad(((i - 1) % 8 + 1)::text, 12, '0'))::uuid,
    'FAC' || lpad(i::text, 4, '0'),
    CASE i % 4 WHEN 0 THEN 'Professor' WHEN 1 THEN 'Associate Professor' ELSE 'Assistant Professor' END
FROM generate_series(1, 40) AS i
ON CONFLICT (tenant_id, employee_number) DO NOTHING;

INSERT INTO students (id, tenant_id, user_id, program_id, admission_term_id, roll_number)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    md5('campusos-user-' || (i + 40))::uuid,
    ('00000000-0000-7000-8000-' || lpad((100 + ((i - 1) % 8 + 1))::text, 12, '0'))::uuid,
    '00000000-0000-7000-8000-000000000012',
    'STU' || lpad(i::text, 6, '0')
FROM generate_series(1, 500) AS i
ON CONFLICT (tenant_id, roll_number) DO NOTHING;

INSERT INTO courses (id, tenant_id, department_id, code, title, credits)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    ('00000000-0000-7000-8000-' || lpad(((i - 1) % 8 + 1)::text, 12, '0'))::uuid,
    'CRS' || lpad(i::text, 4, '0'),
    'Course ' || i,
    CASE i % 3 WHEN 0 THEN 4 ELSE 3 END
FROM generate_series(1, 60) AS i
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO buildings (id, tenant_id, code, name)
SELECT
    ('00000000-0000-7000-8000-' || lpad((200 + i)::text, 12, '0'))::uuid,
    '00000000-0000-7000-8000-000000000001',
    'BLD' || lpad(i::text, 2, '0'),
    'Building ' || i
FROM generate_series(1, 8) AS i
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO rooms (id, tenant_id, building_id, code, name, room_type, capacity, floor)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    ('00000000-0000-7000-8000-' || lpad((200 + ((i - 1) % 8 + 1))::text, 12, '0'))::uuid,
    'RM' || lpad(i::text, 4, '0'),
    'Room ' || i,
    CASE i % 5 WHEN 0 THEN 'LAB' ELSE 'CLASSROOM' END,
    CASE i % 5 WHEN 0 THEN 40 ELSE 60 END,
    ((i - 1) % 4) + 1
FROM generate_series(1, 80) AS i
ON CONFLICT (tenant_id, building_id, code) DO NOTHING;

INSERT INTO equipment (id, tenant_id, room_id, asset_tag, name, category)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    r.id,
    'AST' || lpad(i::text, 6, '0'),
    'Demo Equipment ' || i,
    'COMPUTER'
FROM generate_series(1, 120) AS i
CROSS JOIN LATERAL (
    SELECT id
    FROM rooms
    WHERE tenant_id = '00000000-0000-7000-8000-000000000001'
      AND room_type = 'LAB'
    OFFSET ((i - 1) % 16)
    LIMIT 1
) r
ON CONFLICT (tenant_id, asset_tag) DO NOTHING;

INSERT INTO bookings (
    id,
    tenant_id,
    room_id,
    requester_id,
    title,
    purpose,
    starts_at,
    ends_at,
    status
)
SELECT
    campusos.uuid_v7(),
    '00000000-0000-7000-8000-000000000001',
    r.id,
    md5('campusos-user-' || ((i % 40) + 1))::uuid,
    'Demo Booking ' || i,
    'Realistic room reservation sample',
    ('2026-12-02 09:00:00+05:30'::timestamptz + ((i % 8) * interval '1 hour')),
    ('2026-12-02 10:00:00+05:30'::timestamptz + ((i % 8) * interval '1 hour')),
    CASE i % 4 WHEN 0 THEN 'PENDING' ELSE 'CONFIRMED' END
FROM rooms r
CROSS JOIN generate_series(1, 80) i
WHERE r.tenant_id = '00000000-0000-7000-8000-000000000001'
  AND r.code = 'RM' || lpad(i::text, 4, '0');
