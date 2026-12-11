ALTER TABLE signup_requests
    DROP CONSTRAINT signup_requests_role_check,
    ADD CONSTRAINT signup_requests_role_check CHECK (
        requested_role IN ('STUDENT', 'FACULTY', 'STAFF', 'GUARDIAN', 'ALUMNI', 'ADMIN')
    ),
    DROP CONSTRAINT signup_requests_status_check,
    ADD CONSTRAINT signup_requests_status_check CHECK (
        status IN ('PENDING', 'AUTO_APPROVED', 'APPROVED', 'REJECTED')
    );
