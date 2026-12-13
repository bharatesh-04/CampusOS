package com.campusos.grades;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.sql.Timestamp;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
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
public class AcademicRecordsController {
    private final TenantJdbc tenantJdbc;

    public AcademicRecordsController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @PostMapping("/attendance-sessions")
    @Transactional
    public AcademicRecordsDtos.AttendanceSessionResponse createAttendanceSession(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicRecordsDtos.AttendanceSessionRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (request.sectionId() == null && request.eventId() == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "sectionId or eventId is required");
        }
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO attendance_sessions
                (id, tenant_id, section_id, event_id, title, session_at,
                 opens_at, closes_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.sectionId(), request.eventId(),
            request.title(), Timestamp.from(request.sessionAt()),
            request.opensAt() == null ? null : Timestamp.from(request.opensAt()),
            request.closesAt() == null ? null : Timestamp.from(request.closesAt()),
            principal.id());
        return new AcademicRecordsDtos.AttendanceSessionResponse(
            id, request.sectionId(), request.eventId(),
            request.title(), request.sessionAt());
    }

    @PostMapping("/attendance-sessions/{id}/records")
    @Transactional
    public ResponseEntity<Void> markAttendance(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody java.util.List<AcademicRecordsDtos.AttendanceRecordRequest> requests
    ) {
        tenantJdbc.setContext(principal.tenantId());
        for (AcademicRecordsDtos.AttendanceRecordRequest request : requests) {
            if (!List.of("PRESENT", "ABSENT", "LATE", "EXCUSED")
                .contains(request.status())) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid attendance status");
            }
            tenantJdbc.jdbc().update(
                """
                INSERT INTO attendance_records
                    (tenant_id, session_id, student_id, status, marked_by, notes)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (tenant_id, session_id, student_id) DO UPDATE
                SET status = EXCLUDED.status,
                    marked_by = EXCLUDED.marked_by,
                    notes = EXCLUDED.notes,
                    marked_at = now(),
                    updated_at = now(),
                    version = attendance_records.version + 1
                """,
                principal.tenantId(), id, request.studentId(),
                request.status(), principal.id(), request.notes());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/attendance-sessions/{id}/records")
    @Transactional(readOnly = true)
    public List<AcademicRecordsDtos.AttendanceRecordRequest> attendanceRecords(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        return tenantJdbc.jdbc().query(
            """
            SELECT student_id, status, notes
            FROM attendance_records
            WHERE tenant_id = ? AND session_id = ? AND deleted_at IS NULL
            ORDER BY student_id
            """,
            (rs, row) -> new AcademicRecordsDtos.AttendanceRecordRequest(
                rs.getObject("student_id", UUID.class),
                rs.getString("status"),
                rs.getString("notes")),
            principal.tenantId(), id);
    }

    @PostMapping("/assessments")
    @Transactional
    public AcademicRecordsDtos.AssessmentResponse createAssessment(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicRecordsDtos.AssessmentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO assessments
                (id, tenant_id, section_id, title, assessment_type,
                 max_marks, weight, due_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.sectionId(), request.title(),
            request.assessmentType(), request.maxMarks(), request.weight(),
            request.dueAt() == null ? null : Timestamp.from(request.dueAt()));
        return new AcademicRecordsDtos.AssessmentResponse(
            id, request.sectionId(), request.title(), request.assessmentType(),
            request.maxMarks(), request.weight(), request.dueAt());
    }

    @GetMapping("/assessments")
    @Transactional(readOnly = true)
    public PageResponse<AcademicRecordsDtos.AssessmentResponse> assessments(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) UUID sectionId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicRecordsDtos.AssessmentResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, section_id, title, assessment_type, max_marks, weight, due_at
            FROM assessments
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR section_id = ?::uuid)
            ORDER BY due_at NULLS LAST, title LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicRecordsDtos.AssessmentResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("section_id", UUID.class),
                rs.getString("title"),
                rs.getString("assessment_type"),
                rs.getBigDecimal("max_marks"),
                rs.getBigDecimal("weight"),
                rs.getTimestamp("due_at") == null
                    ? null : rs.getTimestamp("due_at").toInstant()),
            principal.tenantId(), sectionId, sectionId, boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM assessments "
                + "WHERE tenant_id = ? AND deleted_at IS NULL "
                + "AND (?::uuid IS NULL OR section_id = ?::uuid)",
            Long.class, principal.tenantId(), sectionId, sectionId);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/assessments/{id}/grades")
    @Transactional
    public AcademicRecordsDtos.GradeResponse enterGrade(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody AcademicRecordsDtos.GradeRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        java.math.BigDecimal maxMarks = tenantJdbc.jdbc().queryForObject(
            "SELECT max_marks FROM assessments "
                + "WHERE tenant_id = ? AND id = ?",
            java.math.BigDecimal.class, principal.tenantId(), id);
        if (request.marks().compareTo(maxMarks) > 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Marks cannot exceed assessment maximum");
        }
        UUID gradeId = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO grades
                (id, tenant_id, assessment_id, student_id, marks,
                 letter_grade, grade_points, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')
            ON CONFLICT (tenant_id, assessment_id, student_id) DO UPDATE
            SET marks = EXCLUDED.marks,
                letter_grade = EXCLUDED.letter_grade,
                grade_points = EXCLUDED.grade_points,
                status = 'SUBMITTED',
                updated_at = now(),
                version = grades.version + 1
            """,
            gradeId, principal.tenantId(), id, request.studentId(),
            request.marks(), request.letterGrade(), request.gradePoints());
        return new AcademicRecordsDtos.GradeResponse(
            gradeId, id, request.studentId(), request.marks(),
            request.letterGrade(), request.gradePoints(), "SUBMITTED");
    }

    @PostMapping("/grades/{gradeId}/moderate")
    @Transactional
    public AcademicRecordsDtos.GradeResponse moderateGrade(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID gradeId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE grades SET status = 'MODERATED', moderated_by = ?,
                   moderated_at = now(), updated_at = now(),
                   version = version + 1
            WHERE tenant_id = ? AND id = ?
            """,
            principal.id(), principal.tenantId(), gradeId);
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, assessment_id, student_id, marks, letter_grade,
                   grade_points, status
            FROM grades WHERE tenant_id = ? AND id = ?
            """,
            (rs, row) -> new AcademicRecordsDtos.GradeResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("assessment_id", UUID.class),
                rs.getObject("student_id", UUID.class),
                rs.getBigDecimal("marks"),
                rs.getString("letter_grade"),
                rs.getBigDecimal("grade_points"),
                rs.getString("status")),
            principal.tenantId(), gradeId);
    }

    @GetMapping("/students/{studentId}/academic-summary")
    @Transactional(readOnly = true)
    public AcademicRecordsDtos.GradeSummary academicSummary(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID studentId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        List<AcademicRecordsDtos.GradeResponse> grades = tenantJdbc.jdbc().query(
            """
            SELECT g.id, g.assessment_id, g.student_id, g.marks,
                   g.letter_grade, g.grade_points, g.status
            FROM grades g
            WHERE g.tenant_id = ? AND g.student_id = ?
              AND g.deleted_at IS NULL
            ORDER BY g.created_at DESC
            """,
            (rs, row) -> new AcademicRecordsDtos.GradeResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("assessment_id", UUID.class),
                rs.getObject("student_id", UUID.class),
                rs.getBigDecimal("marks"),
                rs.getString("letter_grade"),
                rs.getBigDecimal("grade_points"),
                rs.getString("status")),
            principal.tenantId(), studentId);
        java.math.BigDecimal gpa = grades.stream()
            .filter(grade -> grade.gradePoints() != null)
            .map(AcademicRecordsDtos.GradeResponse::gradePoints)
            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);
        long gradePointCount = grades.stream()
            .filter(grade -> grade.gradePoints() != null)
            .count();
        if (gradePointCount > 0) {
            gpa = gpa.divide(
                java.math.BigDecimal.valueOf(gradePointCount),
                2,
                java.math.RoundingMode.HALF_UP);
        }
        Long present = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM attendance_records
            WHERE tenant_id = ? AND student_id = ? AND status = 'PRESENT'
            """,
            Long.class, principal.tenantId(), studentId);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM attendance_records
            WHERE tenant_id = ? AND student_id = ?
            """,
            Long.class, principal.tenantId(), studentId);
        return new AcademicRecordsDtos.GradeSummary(
            studentId, java.math.BigDecimal.ZERO, gpa,
            present, total, grades);
    }

    @PostMapping("/timetable")
    @Transactional
    public java.util.List<AcademicRecordsDtos.TimetableResponse> generateTimetable(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicRecordsDtos.TimetableGenerateRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        java.time.ZoneId zone;
        try {
            zone = java.time.ZoneId.of(request.timezone());
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Invalid IANA timezone");
        }
        List<java.util.Map<String, Object>> sections = tenantJdbc.jdbc().queryForList(
            """
            SELECT s.id AS section_id, s.faculty_id, s.capacity
            FROM sections s
            JOIN course_offerings co ON co.id = s.course_offering_id
            WHERE s.tenant_id = ? AND co.term_id = ? AND s.deleted_at IS NULL
            ORDER BY s.code
            """,
            principal.tenantId(), request.termId());
        List<java.util.Map<String, Object>> rooms = tenantJdbc.jdbc().queryForList(
            """
            SELECT id, capacity
            FROM rooms
            WHERE tenant_id = ? AND status = 'ACTIVE' AND deleted_at IS NULL
            ORDER BY capacity DESC
            """,
            principal.tenantId());
        List<AcademicRecordsDtos.TimetableResponse> generated = new java.util.ArrayList<>();
        java.time.ZonedDateTime cursor = java.time.ZonedDateTime.now(zone)
            .with(java.time.temporal.ChronoField.HOUR_OF_DAY, 9)
            .withMinute(0)
            .withSecond(0)
            .withNano(0);
        for (int index = 0; index < sections.size(); index++) {
            java.util.Map<String, Object> section = sections.get(index);
            UUID sectionId = (UUID) section.get("section_id");
            UUID facultyId = (UUID) section.get("faculty_id");
            if (facultyId == null) {
                continue;
            }
            int sectionCapacity = ((Number) section.get("capacity")).intValue();
            java.util.Map<String, Object> room = rooms.stream()
                .filter(candidate ->
                    ((Number) candidate.get("capacity")).intValue() >= sectionCapacity)
                .skip(index % Math.max(rooms.size(), 1))
                .findFirst()
                .orElse(null);
            if (room == null) {
                continue;
            }
            UUID roomId = (UUID) room.get("id");
            java.time.ZonedDateTime start = cursor.plusHours((index % 6) * 2);
            java.time.ZonedDateTime end = start.plusHours(1);
            UUID id = UUID.randomUUID();
            try {
                tenantJdbc.jdbc().update(
                    """
                    INSERT INTO timetable_slots
                        (id, tenant_id, term_id, section_id, room_id, faculty_id,
                         starts_at, ends_at, status)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED')
                    """,
                    id, principal.tenantId(), request.termId(), sectionId,
                    roomId, facultyId, Timestamp.from(start.toInstant()),
                    Timestamp.from(end.toInstant()));
                generated.add(new AcademicRecordsDtos.TimetableResponse(
                    id, request.termId(), sectionId, roomId, facultyId,
                    start.toInstant(), end.toInstant(), "PUBLISHED", null));
            } catch (org.springframework.dao.DataIntegrityViolationException exception) {
                generated.add(new AcademicRecordsDtos.TimetableResponse(
                    null, request.termId(), sectionId, roomId, facultyId,
                    start.toInstant(), end.toInstant(), "CONFLICT",
                    "Room, faculty or section conflict"));
            }
        }
        return generated;
    }

    @PostMapping("/timetable/manual")
    @Transactional
    public AcademicRecordsDtos.TimetableResponse createTimetableSlot(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody AcademicRecordsDtos.TimetableRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }
        UUID id = UUID.randomUUID();
        try {
            tenantJdbc.jdbc().update(
                """
                INSERT INTO timetable_slots
                    (id, tenant_id, term_id, section_id, room_id, faculty_id,
                     starts_at, ends_at, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED')
                """,
                id, principal.tenantId(), request.termId(), request.sectionId(),
                request.roomId(), request.facultyId(), Timestamp.from(request.startsAt()),
                Timestamp.from(request.endsAt()));
        } catch (org.springframework.dao.DataIntegrityViolationException exception) {
            if (isTimetableOverlap(exception)) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Room, faculty or section already has a slot at this time");
            }
            throw exception;
        }
        return new AcademicRecordsDtos.TimetableResponse(
            id, request.termId(), request.sectionId(), request.roomId(),
            request.facultyId(), request.startsAt(), request.endsAt(),
            "PUBLISHED", null);
    }

    @PutMapping("/timetable/{id}")
    @Transactional
    public AcademicRecordsDtos.TimetableResponse updateTimetableSlot(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody AcademicRecordsDtos.TimetableRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }
        try {
            int updated = tenantJdbc.jdbc().update(
                """
                UPDATE timetable_slots
                SET term_id = ?, section_id = ?, room_id = ?, faculty_id = ?,
                    starts_at = ?, ends_at = ?, status = 'PUBLISHED',
                    conflict_explanation = NULL, updated_at = now(), version = version + 1
                WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
                """,
                request.termId(), request.sectionId(), request.roomId(), request.facultyId(),
                Timestamp.from(request.startsAt()), Timestamp.from(request.endsAt()),
                id, principal.tenantId());
            if (updated == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Timetable slot not found");
            }
        } catch (org.springframework.dao.DataIntegrityViolationException exception) {
            if (isTimetableOverlap(exception)) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Room, faculty or section already has a slot at this time");
            }
            throw exception;
        }
        return new AcademicRecordsDtos.TimetableResponse(
            id, request.termId(), request.sectionId(), request.roomId(),
            request.facultyId(), request.startsAt(), request.endsAt(),
            "PUBLISHED", null);
    }

    @GetMapping("/timetable")
    @Transactional(readOnly = true)
    public PageResponse<AcademicRecordsDtos.TimetableResponse> timetable(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) UUID termId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<AcademicRecordsDtos.TimetableResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, term_id, section_id, room_id, faculty_id, starts_at,
                   ends_at, status, conflict_explanation
            FROM timetable_slots
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR term_id = ?::uuid)
            ORDER BY starts_at LIMIT ? OFFSET ?
            """,
            (rs, row) -> new AcademicRecordsDtos.TimetableResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("term_id", UUID.class),
                rs.getObject("section_id", UUID.class),
                rs.getObject("room_id", UUID.class),
                rs.getObject("faculty_id", UUID.class),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getString("status"),
                rs.getString("conflict_explanation")),
            principal.tenantId(), termId, termId, boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM timetable_slots "
                + "WHERE tenant_id = ? AND deleted_at IS NULL "
                + "AND (?::uuid IS NULL OR term_id = ?::uuid)",
            Long.class, principal.tenantId(), termId, termId);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/timetable/{id}/publish")
    @Transactional
    public ResponseEntity<Void> publishTimetableSlot(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE timetable_slots SET status = 'PUBLISHED', updated_at = now(), "
                + "version = version + 1 "
                + "WHERE tenant_id = ? AND id = ?",
            principal.tenantId(), id);
        return ResponseEntity.noContent().build();
    }

    private static boolean isTimetableOverlap(
        org.springframework.dao.DataIntegrityViolationException exception
    ) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
            if (cause instanceof java.sql.SQLException sqlException
                && "23P01".equals(sqlException.getSQLState())) {
                return true;
            }
        }
        return false;
    }
}
