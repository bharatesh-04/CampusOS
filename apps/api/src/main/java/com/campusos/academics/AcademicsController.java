package com.campusos.academics;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class AcademicsController {
    private final TenantJdbc tenantJdbc;

    public AcademicsController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/departments")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.DepartmentResponse> departments(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "100") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicsDtos.DepartmentResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, code, name FROM departments
            WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY code LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.DepartmentResponse(
                rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("name")),
            principal.tenantId(), boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM departments WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @GetMapping("/terms")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.TermResponse> terms(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "100") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicsDtos.TermResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, code, name, starts_on, ends_on FROM terms
            WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY starts_on DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.TermResponse(
                rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("name"), rs.getDate("starts_on").toLocalDate(),
                rs.getDate("ends_on").toLocalDate()),
            principal.tenantId(), boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM terms WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @GetMapping("/programs")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.ProgramResponse> programs(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicsDtos.ProgramResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, department_id, code, name, degree_level, status
            FROM programs WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY code LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.ProgramResponse(
                rs.getObject("id", UUID.class), rs.getObject("department_id", UUID.class),
                rs.getString("code"), rs.getString("name"),
                rs.getString("degree_level"), rs.getString("status")),
            principal.tenantId(), boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM programs WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/programs")
    @Transactional
    public AcademicsDtos.ProgramResponse createProgram(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.ProgramRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO programs
                (id, tenant_id, department_id, code, name, degree_level)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.departmentId(), request.code(),
            request.name(), request.degreeLevel());
        return new AcademicsDtos.ProgramResponse(
            id, request.departmentId(), request.code(), request.name(),
            request.degreeLevel(), "ACTIVE");
    }

    @GetMapping("/courses")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.CourseResponse> courses(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<AcademicsDtos.CourseResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, department_id, code, title, credits, level, active
            FROM courses
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(code) LIKE ? OR lower(title) LIKE ?)
            ORDER BY code LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.CourseResponse(
                rs.getObject("id", UUID.class), rs.getObject("department_id", UUID.class),
                rs.getString("code"), rs.getString("title"),
                rs.getBigDecimal("credits"), rs.getString("level"),
                rs.getBoolean("active")),
            principal.tenantId(), search.trim(), pattern, pattern, boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM courses WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/courses")
    @Transactional
    public AcademicsDtos.CourseResponse createCourse(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.CourseRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO courses
                (id, tenant_id, department_id, code, title, credits, level)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.departmentId(), request.code(),
            request.title(), request.credits(), request.level());
        return new AcademicsDtos.CourseResponse(
            id, request.departmentId(), request.code(), request.title(),
            request.credits(), request.level(), true);
    }

    @PutMapping("/courses/{id}")
    @Transactional
    public AcademicsDtos.CourseResponse updateCourse(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody AcademicsDtos.CourseRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE courses SET department_id = ?, code = ?, title = ?, credits = ?,
                   level = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.departmentId(), request.code(), request.title(), request.credits(),
            request.level(), id, principal.tenantId());
        return new AcademicsDtos.CourseResponse(
            id, request.departmentId(), request.code(), request.title(),
            request.credits(), request.level(), true);
    }

    @DeleteMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<Void> deleteCourse(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE courses SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/course-offerings")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.OfferingResponse> offerings(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicsDtos.OfferingResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, course_id, term_id, capacity, status
            FROM course_offerings WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY created_at DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.OfferingResponse(
                rs.getObject("id", UUID.class), rs.getObject("course_id", UUID.class),
                rs.getObject("term_id", UUID.class), rs.getInt("capacity"),
                rs.getString("status")),
            principal.tenantId(), boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM course_offerings WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/course-offerings")
    @Transactional
    public AcademicsDtos.OfferingResponse createOffering(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.OfferingRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO course_offerings
                (id, tenant_id, course_id, term_id, capacity, status)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.courseId(), request.termId(),
            request.capacity(),
            request.status() == null ? "PLANNED" : request.status());
        return new AcademicsDtos.OfferingResponse(
            id, request.courseId(), request.termId(), request.capacity(),
            request.status() == null ? "PLANNED" : request.status());
    }

    @GetMapping("/sections")
    @Transactional(readOnly = true)
    public PageResponse<AcademicsDtos.SectionResponse> sections(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) UUID offeringId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicsDtos.SectionResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, course_offering_id, code, capacity, faculty_id
            FROM sections
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR course_offering_id = ?::uuid)
            ORDER BY code LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicsDtos.SectionResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("course_offering_id", UUID.class),
                rs.getString("code"), rs.getInt("capacity"),
                rs.getObject("faculty_id", UUID.class)),
            principal.tenantId(), offeringId, offeringId, boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM sections WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/sections")
    @Transactional
    public AcademicsDtos.SectionResponse createSection(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.SectionRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (request.facultyId() != null) {
            java.math.BigDecimal limit = tenantJdbc.jdbc().queryForObject(
                "SELECT workload_limit FROM faculty WHERE id = ? AND tenant_id = ?",
                java.math.BigDecimal.class, request.facultyId(), principal.tenantId());
            if (limit == null) {
                limit = java.math.BigDecimal.valueOf(18);
            }
            java.math.BigDecimal assigned = tenantJdbc.jdbc().queryForObject(
                """
                SELECT coalesce(sum(co.credits), 0)
                FROM sections s
                JOIN course_offerings o ON o.id = s.course_offering_id
                JOIN courses co ON co.id = o.course_id
                WHERE s.tenant_id = ? AND s.faculty_id = ?
                  AND s.deleted_at IS NULL
                """,
                java.math.BigDecimal.class, principal.tenantId(), request.facultyId());
            Integer sectionCapacity = request.capacity();
            java.math.BigDecimal current = assigned == null
                ? java.math.BigDecimal.ZERO : assigned;
            if (current.compareTo(limit) >= 0) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Faculty workload limit exceeded");
            }
        }
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO sections
                (id, tenant_id, course_offering_id, code, capacity, faculty_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.courseOfferingId(), request.code(),
            request.capacity(), request.facultyId());
        return new AcademicsDtos.SectionResponse(
            id, request.courseOfferingId(), request.code(),
            request.capacity(), request.facultyId());
    }

    @PostMapping("/enrollments")
    @Transactional
    public AcademicsDtos.EnrollmentResponse enroll(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.EnrollmentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID offeringId = tenantJdbc.jdbc().queryForObject(
            "SELECT course_offering_id FROM sections WHERE id = ? AND tenant_id = ?",
            UUID.class, request.sectionId(), principal.tenantId());
        Integer capacity = tenantJdbc.jdbc().queryForObject(
            "SELECT capacity FROM sections WHERE id = ? AND tenant_id = ?",
            Integer.class, request.sectionId(), principal.tenantId());
        Integer enrollmentCount = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM enrollments
            WHERE tenant_id = ? AND section_id = ? AND status = 'ENROLLED'
              AND deleted_at IS NULL
            """,
            Integer.class, principal.tenantId(), request.sectionId());
        if (enrollmentCount >= capacity) {
            Integer nextPosition = tenantJdbc.jdbc().queryForObject(
                "SELECT coalesce(max(position), 0) + 1 FROM enrollment_waitlists "
                    + "WHERE tenant_id = ? AND section_id = ?",
                Integer.class, principal.tenantId(), request.sectionId());
            tenantJdbc.jdbc().update(
                """
                INSERT INTO enrollment_waitlists
                    (tenant_id, student_id, section_id, position)
                VALUES (?, ?, ?, ?)
                ON CONFLICT (tenant_id, student_id, section_id) DO UPDATE
                SET position = EXCLUDED.position, updated_at = now()
                """,
                principal.tenantId(), request.studentId(),
                request.sectionId(), nextPosition);
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Section full; student added to waitlist");
        }
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO enrollments
                (id, tenant_id, student_id, section_id, status)
            VALUES (?, ?, ?, ?, 'ENROLLED')
            ON CONFLICT (tenant_id, student_id, section_id) DO UPDATE
            SET status = 'ENROLLED', dropped_at = NULL, updated_at = now()
            """,
            id, principal.tenantId(), request.studentId(), request.sectionId());
        return new AcademicsDtos.EnrollmentResponse(
            id, request.studentId(), request.sectionId(), "ENROLLED",
            java.time.Instant.now());
    }

    @PostMapping("/enrollments/drop")
    @Transactional
    public ResponseEntity<Void> dropEnrollment(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicsDtos.DropRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE enrollments SET status = 'DROPPED', dropped_at = now(),
                   updated_at = now(), version = version + 1
            WHERE tenant_id = ? AND student_id = ? AND section_id = ?
              AND status = 'ENROLLED'
            """,
            principal.tenantId(), request.studentId(), request.sectionId());
        UUID nextStudent = tenantJdbc.jdbc().query(
            """
            SELECT student_id FROM enrollment_waitlists
            WHERE tenant_id = ? AND section_id = ? AND promoted_at IS NULL
              AND deleted_at IS NULL
            ORDER BY position LIMIT 1
            """,
            rs -> rs.next() ? rs.getObject("student_id", UUID.class) : null,
            principal.tenantId(), request.sectionId());
        if (nextStudent != null) {
            UUID enrollmentId = UUID.randomUUID();
            tenantJdbc.jdbc().update(
                """
                INSERT INTO enrollments
                    (id, tenant_id, student_id, section_id, status)
                VALUES (?, ?, ?, ?, 'ENROLLED')
                ON CONFLICT (tenant_id, student_id, section_id) DO UPDATE
                SET status = 'ENROLLED', dropped_at = NULL, updated_at = now()
                """,
                enrollmentId, principal.tenantId(), nextStudent, request.sectionId());
            tenantJdbc.jdbc().update(
                "UPDATE enrollment_waitlists SET promoted_at = now(), updated_at = now() "
                    + "WHERE tenant_id = ? AND section_id = ? AND student_id = ?",
                principal.tenantId(), request.sectionId(), nextStudent);
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/prerequisites")
    @Transactional(readOnly = true)
    public List<PrerequisiteResponse> prerequisites(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam UUID courseId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        return tenantJdbc.jdbc().query(
            """
            SELECT prerequisite_course_id
            FROM course_prerequisites
            WHERE tenant_id = ? AND course_id = ? AND deleted_at IS NULL
            ORDER BY prerequisite_course_id
            """,
            (rs, row) -> new PrerequisiteResponse(
                rs.getObject("prerequisite_course_id", UUID.class)),
            principal.tenantId(), courseId);
    }

    @PostMapping("/prerequisites")
    @Transactional
    public PrerequisiteResponse addPrerequisite(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestBody PrerequisiteRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (request.courseId().equals(request.prerequisiteCourseId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "A course cannot be its own prerequisite");
        }
        tenantJdbc.jdbc().update(
            """
            INSERT INTO course_prerequisites
                (tenant_id, course_id, prerequisite_course_id)
            VALUES (?, ?, ?)
            ON CONFLICT (tenant_id, course_id, prerequisite_course_id) DO NOTHING
            """,
            principal.tenantId(), request.courseId(),
            request.prerequisiteCourseId());
        return new PrerequisiteResponse(request.prerequisiteCourseId());
    }

    public record PrerequisiteRequest(
        UUID courseId,
        UUID prerequisiteCourseId
    ) {}

    public record PrerequisiteResponse(UUID prerequisiteCourseId) {}
}
