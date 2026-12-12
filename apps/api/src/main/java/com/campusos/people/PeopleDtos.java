package com.campusos.people;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.util.UUID;

public final class PeopleDtos {
    private PeopleDtos() {}

    public record StudentRequest(
        @NotBlank @Email String email,
        @NotBlank String displayName,
        UUID programId,
        UUID admissionTermId,
        @NotBlank String rollNumber
    ) {}

    public record StudentResponse(
        UUID id,
        UUID userId,
        UUID programId,
        UUID admissionTermId,
        String rollNumber,
        String admissionStatus,
        String email,
        String displayName
    ) {}

    public record StudentBulkError(int row, String field, String message, String value) {}

    public record StudentBulkResponse(int accepted, int rejected, java.util.List<StudentBulkError> errors) {}

    public record FacultyRequest(
        @Email @NotBlank String email,
        @NotBlank String displayName,
        UUID departmentId,
        @NotBlank String employeeNumber,
        String designation,
        BigDecimal workloadLimit
    ) {}

    public record FacultyResponse(
        UUID id,
        UUID userId,
        UUID departmentId,
        String employeeNumber,
        String designation,
        BigDecimal workloadLimit,
        String email,
        String displayName
    ) {}

    public record StaffRequest(
        @Email @NotBlank String email,
        @NotBlank String displayName,
        UUID departmentId,
        @NotBlank String employeeNumber,
        String roleTitle
    ) {}

    public record StaffResponse(
        UUID id,
        UUID userId,
        UUID departmentId,
        String employeeNumber,
        String roleTitle,
        String email,
        String displayName
    ) {}
}
