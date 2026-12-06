CREATE TABLE curricula (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    program_id uuid NOT NULL REFERENCES programs(id),
    term_id uuid NOT NULL REFERENCES terms(id),
    name varchar(200) NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, program_id, term_id, name)
);

CREATE TABLE curriculum_courses (
    id uuid PRIMARY KEY DEFAULT campusos.uuid_v7(),
    tenant_id uuid NOT NULL REFERENCES tenants(id),
    curriculum_id uuid NOT NULL REFERENCES curricula(id),
    course_id uuid NOT NULL REFERENCES courses(id),
    semester_number integer NOT NULL,
    is_required boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, curriculum_id, course_id),
    CONSTRAINT curriculum_semester_check CHECK (semester_number > 0)
);

ALTER TABLE curricula ENABLE ROW LEVEL SECURITY;
ALTER TABLE curricula FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON curricula
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

ALTER TABLE curriculum_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE curriculum_courses FORCE ROW LEVEL SECURITY;
CREATE POLICY campusos_tenant_isolation ON curriculum_courses
    USING (tenant_id = campusos.current_tenant_id())
    WITH CHECK (tenant_id = campusos.current_tenant_id());

CREATE INDEX students_roll_search_idx
    ON students (tenant_id, roll_number) WHERE deleted_at IS NULL;
CREATE INDEX courses_department_active_idx
    ON courses (tenant_id, department_id, active) WHERE deleted_at IS NULL;
CREATE INDEX sections_offering_idx
    ON sections (tenant_id, course_offering_id) WHERE deleted_at IS NULL;
CREATE INDEX curriculum_program_term_idx
    ON curricula (tenant_id, program_id, term_id) WHERE deleted_at IS NULL;
