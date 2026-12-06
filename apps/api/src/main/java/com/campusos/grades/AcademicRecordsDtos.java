package com.campusos.grades;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AcademicRecordsDtos {
    private AcademicRecordsDtos() {}

    public record AttendanceSessionRequest(
        UUID sectionId,
        UUID eventId,
        @NotBlank String title,
        @NotNull Instant sessionAt,
        Instant opensAt,
        Instant closesAt
    ) {}

    public record AttendanceSessionResponse(
        UUID id,
        UUID sectionId,
        UUID eventId,
        String title,
        Instant sessionAt
    ) {}

    public record AttendanceRecordRequest(
        @NotNull UUID studentId,
        @NotBlank String status,
        String notes
    ) {}

    public record AssessmentRequest(
        @NotNull UUID sectionId,
        @NotBlank String title,
        @NotBlank String assessmentType,
        @DecimalMin("0.01") BigDecimal maxMarks,
        @DecimalMin("0.00") BigDecimal weight,
        Instant dueAt
    ) {}

    public record AssessmentResponse(
        UUID id,
        UUID sectionId,
        String title,
        String assessmentType,
        BigDecimal maxMarks,
        BigDecimal weight,
        Instant dueAt
    ) {}

    public record GradeRequest(
        @NotNull UUID studentId,
        @DecimalMin("0.00") BigDecimal marks,
        String letterGrade,
        BigDecimal gradePoints
    ) {}

    public record GradeResponse(
        UUID id,
        UUID assessmentId,
        UUID studentId,
        BigDecimal marks,
        String letterGrade,
        BigDecimal gradePoints,
        String status
    ) {}

    public record GradeSummary(
        UUID studentId,
        BigDecimal weightedScore,
        BigDecimal gpa,
        long presentCount,
        long totalSessions,
        List<GradeResponse> grades
    ) {}

    public record TimetableRequest(
        @NotNull UUID termId,
        @NotNull UUID sectionId,
        @NotNull UUID roomId,
        @NotNull UUID facultyId,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt
    ) {}

    public record TimetableGenerateRequest(
        @NotNull UUID termId,
        @NotBlank String timezone
    ) {}

    public record TimetableResponse(
        UUID id,
        UUID termId,
        UUID sectionId,
        UUID roomId,
        UUID facultyId,
        Instant startsAt,
        Instant endsAt,
        String status,
        String conflictExplanation
    ) {}
}
