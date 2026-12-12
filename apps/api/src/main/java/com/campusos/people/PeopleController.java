package com.campusos.people;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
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
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
public class PeopleController {
    private final TenantJdbc tenantJdbc;

    @GetMapping(value = "/students/export", produces = "text/csv")
    @Transactional(readOnly = true)
    public ResponseEntity<String> exportStudents(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        tenantJdbc.setContext(principal.tenantId());
        List<String> rows = tenantJdbc.jdbc().queryForList(
            """
            SELECT u.email || ',' || u.display_name || ',' || s.roll_number
                   || ',' || p.code || ',' || t.code AS csv_row
            FROM students s
            JOIN users u ON u.id = s.user_id
            JOIN programs p ON p.id = s.program_id
            JOIN terms t ON t.id = s.admission_term_id
            WHERE s.tenant_id = ? AND s.deleted_at IS NULL
            ORDER BY s.roll_number
            """,
            String.class,
            principal.tenantId()
        );
        String csv = "email,display_name,roll_number,program_code,term_code\n"
            + String.join("\n", rows);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("text/csv"))
            .header("Content-Disposition", "attachment; filename=\"students.csv\"")
            .body(csv);
    }

    public PeopleController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/students")
    @Transactional(readOnly = true)
    public PageResponse<PeopleDtos.StudentResponse> students(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search,
        @RequestParam(required = false) UUID programId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<PeopleDtos.StudentResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT s.id, s.user_id, s.program_id, s.admission_term_id, s.roll_number,
                   s.admission_status, u.email, u.display_name
            FROM students s
            JOIN users u ON u.id = s.user_id AND u.tenant_id = s.tenant_id
            WHERE s.tenant_id = ? AND s.deleted_at IS NULL
              AND (? = '' OR lower(s.roll_number) LIKE ? OR lower(u.display_name) LIKE ?)
              AND (?::uuid IS NULL OR s.program_id = ?::uuid)
            ORDER BY s.roll_number
            LIMIT ? OFFSET ?
            """,
            (rs, row) -> new PeopleDtos.StudentResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("user_id", UUID.class),
                rs.getObject("program_id", UUID.class),
                rs.getObject("admission_term_id", UUID.class),
                rs.getString("roll_number"),
                rs.getString("admission_status"),
                rs.getString("email"),
                rs.getString("display_name")
            ),
            principal.tenantId(), search.trim().isEmpty() ? "" : search.trim().toLowerCase(),
            pattern, pattern, programId == null ? null : programId,
            programId, boundedSize, offset
        );
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*)
            FROM students s
            JOIN users u ON u.id = s.user_id AND u.tenant_id = s.tenant_id
            WHERE s.tenant_id = ? AND s.deleted_at IS NULL
              AND (? = '' OR lower(s.roll_number) LIKE ? OR lower(u.display_name) LIKE ?)
              AND (?::uuid IS NULL OR s.program_id = ?::uuid)
            """,
            Long.class,
            principal.tenantId(), search.trim().isEmpty() ? "" : search.trim().toLowerCase(),
            pattern, pattern, programId == null ? null : programId, programId
        );
        int totalPages = (int) ((total + boundedSize - 1) / boundedSize);
        return new PageResponse<>(items, page, boundedSize, total, totalPages);
    }

    @PostMapping("/students")
    @Transactional
    public PeopleDtos.StudentResponse createStudent(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody PeopleDtos.StudentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            "INSERT INTO users (id, tenant_id, email, display_name) VALUES (?, ?, ?, ?)",
            userId, principal.tenantId(), request.email(), request.displayName()
        );
        tenantJdbc.jdbc().update(
            """
            INSERT INTO students
                (id, tenant_id, user_id, program_id, admission_term_id, roll_number)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            studentId, principal.tenantId(), userId, request.programId(),
            request.admissionTermId(), request.rollNumber()
        );
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT s.id, s.user_id, s.program_id, s.admission_term_id, s.roll_number,
                   s.admission_status, u.email, u.display_name
            FROM students s JOIN users u ON u.id = s.user_id
            WHERE s.id = ? AND s.tenant_id = ?
            """,
            (rs, row) -> new PeopleDtos.StudentResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getObject("program_id", UUID.class), rs.getObject("admission_term_id", UUID.class),
                rs.getString("roll_number"), rs.getString("admission_status"),
                rs.getString("email"), rs.getString("display_name")
            ),
            studentId, principal.tenantId()
        );
    }

    @GetMapping("/students/{id}")
    @Transactional(readOnly = true)
    public PeopleDtos.StudentResponse getStudent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT s.id, s.user_id, s.program_id, s.admission_term_id, s.roll_number,
                   s.admission_status, u.email, u.display_name
            FROM students s JOIN users u ON u.id = s.user_id
            WHERE s.id = ? AND s.tenant_id = ? AND s.deleted_at IS NULL
            """,
            (rs, row) -> new PeopleDtos.StudentResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getObject("program_id", UUID.class), rs.getObject("admission_term_id", UUID.class),
                rs.getString("roll_number"), rs.getString("admission_status"),
                rs.getString("email"), rs.getString("display_name")
            ),
            id, principal.tenantId()
        );
    }

    @PutMapping("/students/{id}")
    @Transactional
    public PeopleDtos.StudentResponse updateStudent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody PeopleDtos.StudentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = tenantJdbc.jdbc().queryForObject(
            "SELECT user_id FROM students WHERE id = ? AND tenant_id = ?",
            UUID.class, id, principal.tenantId()
        );
        tenantJdbc.jdbc().update(
            "UPDATE users SET email = ?, display_name = ?, updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            request.email(), request.displayName(), userId, principal.tenantId()
        );
        tenantJdbc.jdbc().update(
            "UPDATE students SET program_id = ?, admission_term_id = ?, roll_number = ?, "
                + "updated_at = now(), version = version + 1 WHERE id = ? AND tenant_id = ?",
            request.programId(), request.admissionTermId(), request.rollNumber(),
            id, principal.tenantId()
        );
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT s.id, s.user_id, s.program_id, s.admission_term_id, s.roll_number,
                   s.admission_status, u.email, u.display_name
            FROM students s JOIN users u ON u.id = s.user_id
            WHERE s.id = ? AND s.tenant_id = ?
            """,
            (rs, row) -> new PeopleDtos.StudentResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getObject("program_id", UUID.class), rs.getObject("admission_term_id", UUID.class),
                rs.getString("roll_number"), rs.getString("admission_status"),
                rs.getString("email"), rs.getString("display_name")
            ),
            id, principal.tenantId()
        );
    }

    @DeleteMapping("/students/{id}")
    @Transactional
    public ResponseEntity<Void> deleteStudent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE students SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL",
            id, principal.tenantId()
        );
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/students/import")
    @Transactional
    public PeopleDtos.StudentBulkResponse importStudents(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam("file") MultipartFile file
    ) throws Exception {
        tenantJdbc.setContext(principal.tenantId());
        List<PeopleDtos.StudentBulkError> errors = new ArrayList<>();
        int accepted = 0;
        int rejected = 0;
        try (BufferedReader reader = new BufferedReader(
            new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            int row = 1;
            reader.readLine();
            while ((line = reader.readLine()) != null) {
                row++;
                String[] columns = line.split(",", -1);
                if (columns.length != 5) {
                    rejected++;
                    errors.add(new PeopleDtos.StudentBulkError(row, "row", "Expected 5 columns", line));
                    continue;
                }
                String email = columns[0].trim();
                String name = columns[1].trim();
                String roll = columns[2].trim();
                String programCode = columns[3].trim();
                String termCode = columns[4].trim();
                if (email.isBlank() || name.isBlank() || roll.isBlank()
                    || !email.contains("@")) {
                    rejected++;
                    errors.add(new PeopleDtos.StudentBulkError(row, "email/name/roll",
                        "Required fields missing or invalid", line));
                    continue;
                }
                try {
                    UUID programId = tenantJdbc.jdbc().queryForObject(
                        "SELECT id FROM programs WHERE tenant_id = ? AND code = ?",
                        UUID.class, principal.tenantId(), programCode);
                    UUID termId = tenantJdbc.jdbc().queryForObject(
                        "SELECT id FROM terms WHERE tenant_id = ? AND code = ?",
                        UUID.class, principal.tenantId(), termCode);
                    UUID userId = UUID.randomUUID();
                    tenantJdbc.jdbc().update(
                        "INSERT INTO users (id, tenant_id, email, display_name) "
                            + "VALUES (?, ?, ?, ?) ON CONFLICT (tenant_id, email) DO NOTHING",
                        userId, principal.tenantId(), email, name);
                    UUID existingUserId = tenantJdbc.jdbc().queryForObject(
                        "SELECT id FROM users WHERE tenant_id = ? AND email = ?",
                        UUID.class, principal.tenantId(), email);
                    tenantJdbc.jdbc().update(
                        """
                        INSERT INTO students
                            (tenant_id, user_id, program_id, admission_term_id, roll_number)
                        VALUES (?, ?, ?, ?, ?)
                        ON CONFLICT (tenant_id, roll_number) DO NOTHING
                        """,
                        principal.tenantId(), existingUserId, programId, termId, roll);
                    accepted++;
                } catch (RuntimeException exception) {
                    rejected++;
                    errors.add(new PeopleDtos.StudentBulkError(
                        row, "references", "Program or term not found", line));
                }
            }
        }
        return new PeopleDtos.StudentBulkResponse(accepted, rejected, errors);
    }

    @GetMapping("/faculty")
    @Transactional(readOnly = true)
    public PageResponse<PeopleDtos.FacultyResponse> faculty(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.toLowerCase() + "%";
        List<PeopleDtos.FacultyResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT f.id, f.user_id, f.department_id, f.employee_number,
                   f.designation, f.workload_limit, u.email, u.display_name
            FROM faculty f
            JOIN users u ON u.id = f.user_id
            WHERE f.tenant_id = ? AND f.deleted_at IS NULL
              AND (? = '' OR lower(f.employee_number) LIKE ? OR lower(u.display_name) LIKE ?)
            ORDER BY f.employee_number LIMIT ? OFFSET ?
            """,
            (rs, row) -> new PeopleDtos.FacultyResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getObject("department_id", UUID.class),
                rs.getString("employee_number"), rs.getString("designation"),
                rs.getBigDecimal("workload_limit"), rs.getString("email"),
                rs.getString("display_name")
            ),
            principal.tenantId(), search, pattern, pattern, boundedSize, offset
        );
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM faculty WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/faculty")
    @Transactional
    public PeopleDtos.FacultyResponse createFaculty(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody PeopleDtos.FacultyRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = UUID.randomUUID();
        UUID facultyId = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            "INSERT INTO users (id, tenant_id, email, display_name) VALUES (?, ?, ?, ?)",
            userId, principal.tenantId(), request.email(), request.displayName());
        tenantJdbc.jdbc().update(
            """
            INSERT INTO faculty
                (id, tenant_id, user_id, department_id, employee_number,
                 designation, workload_limit)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            facultyId, principal.tenantId(), userId, request.departmentId(),
            request.employeeNumber(), request.designation(),
            request.workloadLimit() == null ? java.math.BigDecimal.valueOf(18)
                : request.workloadLimit());
        return new PeopleDtos.FacultyResponse(
            facultyId, userId, request.departmentId(), request.employeeNumber(),
            request.designation(),
            request.workloadLimit() == null ? java.math.BigDecimal.valueOf(18)
                : request.workloadLimit(), request.email(), request.displayName());
    }

    @PutMapping("/faculty/{id}")
    @Transactional
    public PeopleDtos.FacultyResponse updateFaculty(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody PeopleDtos.FacultyRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = tenantJdbc.jdbc().queryForObject(
            "SELECT user_id FROM faculty WHERE id = ? AND tenant_id = ?",
            UUID.class, id, principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE users SET email = ?, display_name = ?, updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            request.email(), request.displayName(), userId, principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE faculty SET department_id = ?, employee_number = ?, designation = ?,
                   workload_limit = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.departmentId(), request.employeeNumber(), request.designation(),
            request.workloadLimit() == null ? java.math.BigDecimal.valueOf(18)
                : request.workloadLimit(), id, principal.tenantId());
        return new PeopleDtos.FacultyResponse(
            id, userId, request.departmentId(), request.employeeNumber(),
            request.designation(),
            request.workloadLimit() == null ? java.math.BigDecimal.valueOf(18)
                : request.workloadLimit(), request.email(), request.displayName());
    }

    @DeleteMapping("/faculty/{id}")
    @Transactional
    public ResponseEntity<Void> deleteFaculty(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE faculty SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/staff")
    @Transactional(readOnly = true)
    public PageResponse<PeopleDtos.StaffResponse> staff(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<PeopleDtos.StaffResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT s.id, s.user_id, s.department_id, s.employee_number,
                   s.role_title, u.email, u.display_name
            FROM staff s JOIN users u ON u.id = s.user_id AND u.tenant_id = s.tenant_id
            WHERE s.tenant_id = ? AND s.deleted_at IS NULL
            ORDER BY employee_number LIMIT ? OFFSET ?
            """,
            (rs, row) -> new PeopleDtos.StaffResponse(
                rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class),
                rs.getObject("department_id", UUID.class),
                rs.getString("employee_number"), rs.getString("role_title"),
                rs.getString("email"), rs.getString("display_name")),
            principal.tenantId(), boundedSize, offset);
        long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM staff WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/staff")
    @Transactional
    public PeopleDtos.StaffResponse createStaff(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody PeopleDtos.StaffRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = UUID.randomUUID();
        UUID staffId = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            "INSERT INTO users (id, tenant_id, email, display_name) VALUES (?, ?, ?, ?)",
            userId, principal.tenantId(), request.email(), request.displayName());
        tenantJdbc.jdbc().update(
            """
            INSERT INTO staff
                (id, tenant_id, user_id, department_id, employee_number, role_title)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            staffId, principal.tenantId(), userId, request.departmentId(),
            request.employeeNumber(), request.roleTitle());
        return new PeopleDtos.StaffResponse(
            staffId, userId, request.departmentId(),
            request.employeeNumber(), request.roleTitle(),
            request.email(), request.displayName());
    }

    @PutMapping("/staff/{id}")
    @Transactional
    public PeopleDtos.StaffResponse updateStaff(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody PeopleDtos.StaffRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID userId = tenantJdbc.jdbc().queryForObject(
            "SELECT user_id FROM staff WHERE id = ? AND tenant_id = ?",
            UUID.class, id, principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE users SET email = ?, display_name = ?, updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            request.email(), request.displayName(), userId, principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE staff SET department_id = ?, employee_number = ?, role_title = ?,
                   updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.departmentId(), request.employeeNumber(), request.roleTitle(),
            id, principal.tenantId());
        return new PeopleDtos.StaffResponse(
            id, userId, request.departmentId(),
            request.employeeNumber(), request.roleTitle(),
            request.email(), request.displayName());
    }

    @DeleteMapping("/staff/{id}")
    @Transactional
    public ResponseEntity<Void> deleteStaff(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE staff SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }
}
