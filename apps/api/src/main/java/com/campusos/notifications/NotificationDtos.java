package com.campusos.notifications;

import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.UUID;

public final class NotificationDtos {
    private NotificationDtos() {}

    public record NotificationResponse(
        UUID id,
        String type,
        String title,
        String body,
        Instant createdAt,
        Instant readAt
    ) {}

    public record PreferenceRequest(
        @NotBlank String channel,
        boolean enabled,
        String quietHoursStart,
        String quietHoursEnd
    ) {}

    public record AnnouncementRequest(
        @NotBlank String title,
        @NotBlank String body,
        java.util.Map<String, Object> audience,
        Instant expiresAt
    ) {}

    public record AnnouncementResponse(
        UUID id,
        String title,
        String body,
        Instant publishedAt,
        Instant expiresAt
    ) {}
}
