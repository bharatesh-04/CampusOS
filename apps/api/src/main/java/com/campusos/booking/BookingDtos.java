package com.campusos.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class BookingDtos {
    private BookingDtos() {}

    public record BookingRequest(
        @NotNull UUID roomId,
        @NotBlank String title,
        String purpose,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt,
        Integer priority,
        RecurrenceRequest recurrence
    ) {}

    public record RecurrenceRequest(
        @NotBlank String rrule,
        Instant untilAt,
        @NotBlank String timezone
    ) {}

    public record BookingResponse(
        UUID id,
        UUID roomId,
        UUID requesterId,
        String title,
        Instant startsAt,
        Instant endsAt,
        String status,
        int priority
    ) {}

    public record AvailabilityRequest(
        @NotNull Instant startsAt,
        @NotNull Instant endsAt,
        Integer capacity,
        UUID buildingId,
        String roomType
    ) {}

    public record AvailabilityResponse(
        UUID roomId,
        String roomCode,
        String roomName,
        int capacity,
        boolean available,
        java.util.List<ConflictResponse> conflicts
    ) {}

    public record ConflictResponse(
        UUID bookingId,
        String title,
        Instant startsAt,
        Instant endsAt,
        String status
    ) {}

    public record WaitlistRequest(
        @NotNull UUID roomId,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt
    ) {}

    public record WaitlistResponse(
        UUID id,
        UUID roomId,
        int position,
        Instant startsAt,
        Instant endsAt
    ) {}

    public record LoanRequest(
        @NotNull UUID equipmentId,
        @NotNull UUID borrowerId,
        @NotNull Instant dueAt
    ) {}

    public record LoanResponse(
        UUID id,
        UUID equipmentId,
        UUID borrowerId,
        Instant issuedAt,
        Instant dueAt,
        Instant returnedAt,
        String status
    ) {}
}
