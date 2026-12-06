package com.campusos.reporting;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public final class ReportingDtos {
    private ReportingDtos() {}

    public record ReportRequest(
        @NotBlank String reportType,
        @Pattern(regexp = "CSV|XLSX|PDF") String format,
        Map<String, Object> parameters
    ) {}

    public record ReportResponse(
        UUID id,
        String reportType,
        String format,
        String status,
        UUID fileId,
        Instant createdAt,
        Instant finishedAt
    ) {}

    public record SearchResult(
        UUID entityId,
        String entityType,
        String title,
        String subtitle
    ) {}

    public record WebhookRequest(
        @NotBlank String name,
        @NotBlank String url,
        @NotBlank String secret,
        java.util.List<String> events
    ) {}

    public record WebhookResponse(
        UUID id,
        String name,
        String url,
        boolean enabled,
        java.util.List<String> events
    ) {}
}
