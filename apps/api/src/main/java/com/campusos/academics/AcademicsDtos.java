package com.campusos.academics;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.util.UUID;

public final class AcademicsDtos {
    private AcademicsDtos() {}

    public record ProgramRequest(
        UUID departmentId,
        @NotBlank String code,
        @NotBlank String name,
        @NotBlank String degreeLevel
    ) {}

    public record ProgramResponse(
        UUID id,
        UUID departmentId,
        String code,
        String name,
        String degreeLevel,
        String status
    ) {}

    public record DepartmentResponse(UUID id, String code, String name) {}

    public record TermResponse(
        UUID id,
        String code,
        String name,
        java.time.LocalDate startsOn,
        java.time.LocalDate endsOn
    ) {}

    public record CourseRequest(
        UUID departmentId,
        @NotBlank String code,
        @NotBlank String title,
        @DecimalMin("0.01") BigDecimal credits,
        String level
    ) {}

    public record CourseResponse(
        UUID id,
        UUID departmentId,
        String code,
        String title,
        BigDecimal credits,
        String level,
        boolean active
    ) {}

    public record OfferingRequest(
        UUID courseId,
        UUID termId,
        @Min(1) int capacity,
        String status
    ) {}

    public record OfferingResponse(
        UUID id,
        UUID courseId,
        UUID termId,
        int capacity,
        String status
    ) {}

    public record SectionRequest(
        UUID courseOfferingId,
        @NotBlank String code,
        @Min(1) int capacity,
        UUID facultyId
    ) {}

    public record SectionResponse(
        UUID id,
        UUID courseOfferingId,
        String code,
        int capacity,
        UUID facultyId
    ) {}

    public record EnrollmentRequest(UUID studentId, UUID sectionId) {}

    public record EnrollmentResponse(
        UUID id,
        UUID studentId,
        UUID sectionId,
        String status,
        java.time.Instant enrolledAt
    ) {}

    public record DropRequest(UUID studentId, UUID sectionId) {}
}
