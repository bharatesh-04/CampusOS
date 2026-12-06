package com.campusos.activities;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class ActivitiesDtos {
    private ActivitiesDtos() {}

    public record EventRequest(
        @NotBlank String title,
        String description,
        @NotNull Instant startsAt,
        @NotNull Instant endsAt,
        UUID roomId,
        @Min(1) Integer capacity
    ) {}

    public record EventResponse(
        UUID id,
        UUID organizerId,
        String title,
        String description,
        Instant startsAt,
        Instant endsAt,
        UUID roomId,
        Integer capacity,
        String status
    ) {}

    public record RegistrationResponse(
        UUID id,
        UUID eventId,
        UUID userId,
        String status
    ) {}

    public record MarkAttendanceRequest(
        @NotBlank String status,
        String notes
    ) {}
}
