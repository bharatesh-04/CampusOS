package com.campusos.notifications;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalTime;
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
import com.fasterxml.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/v1")
public class NotificationController {
    private final TenantJdbc tenantJdbc;
    private final ObjectMapper objectMapper;

    public NotificationController(TenantJdbc tenantJdbc, ObjectMapper objectMapper) {
        this.tenantJdbc = tenantJdbc;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/notifications")
    @Transactional(readOnly = true)
    public PageResponse<NotificationDtos.NotificationResponse> notifications(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "false") boolean unreadOnly
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<NotificationDtos.NotificationResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, type, title, body, created_at, read_at
            FROM notifications
            WHERE tenant_id = ? AND recipient_id = ? AND deleted_at IS NULL
              AND (? = false OR read_at IS NULL)
            ORDER BY created_at DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new NotificationDtos.NotificationResponse(
                rs.getObject("id", UUID.class),
                rs.getString("type"),
                rs.getString("title"),
                rs.getString("body"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("read_at") == null
                    ? null : rs.getTimestamp("read_at").toInstant()),
            principal.tenantId(), principal.id(), unreadOnly,
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM notifications
            WHERE tenant_id = ? AND recipient_id = ? AND deleted_at IS NULL
              AND (? = false OR read_at IS NULL)
            """,
            Long.class, principal.tenantId(), principal.id(), unreadOnly);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/notifications/{id}/read")
    @Transactional
    public ResponseEntity<Void> readNotification(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE notifications SET read_at = coalesce(read_at, now()), "
                + "updated_at = now() "
                + "WHERE tenant_id = ? AND recipient_id = ? AND id = ?",
            principal.tenantId(), principal.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/notifications/read-all")
    @Transactional
    public ResponseEntity<Void> readAll(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE notifications SET read_at = coalesce(read_at, now()), "
                + "updated_at = now() "
                + "WHERE tenant_id = ? AND recipient_id = ? AND read_at IS NULL",
            principal.tenantId(), principal.id());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/notification-preferences")
    @Transactional
    public ResponseEntity<Void> savePreference(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody NotificationDtos.PreferenceRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!List.of("IN_APP", "EMAIL", "PUSH").contains(request.channel())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Invalid notification channel");
        }
        LocalTime quietStart = request.quietHoursStart() == null
            ? null : LocalTime.parse(request.quietHoursStart());
        LocalTime quietEnd = request.quietHoursEnd() == null
            ? null : LocalTime.parse(request.quietHoursEnd());
        tenantJdbc.jdbc().update(
            """
            INSERT INTO notification_preferences
                (tenant_id, user_id, channel, enabled, quiet_hours_start, quiet_hours_end)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT (tenant_id, user_id, channel) DO UPDATE
            SET enabled = EXCLUDED.enabled,
                quiet_hours_start = EXCLUDED.quiet_hours_start,
                quiet_hours_end = EXCLUDED.quiet_hours_end,
                updated_at = now(),
                version = notification_preferences.version + 1
            """,
            principal.tenantId(), principal.id(), request.channel(),
            request.enabled(), quietStart, quietEnd);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/announcements")
    @Transactional
    public NotificationDtos.AnnouncementResponse createAnnouncement(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody NotificationDtos.AnnouncementRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        Instant now = Instant.now();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO announcements
                (id, tenant_id, author_id, title, body, audience,
                 published_at, expires_at)
            VALUES (?, ?, ?, ?, ?, cast(? as jsonb), now(), ?)
            """,
            id, principal.tenantId(), principal.id(), request.title(),
            request.body(),
            audienceJson(request.audience()),
            request.expiresAt() == null
                ? null : Timestamp.from(request.expiresAt()));
        return new NotificationDtos.AnnouncementResponse(
            id, request.title(), request.body(), now, request.expiresAt());
    }

    private String audienceJson(java.util.Map<String, Object> audience) {
        try {
            return objectMapper.writeValueAsString(
                audience == null ? java.util.Map.of() : audience);
        } catch (com.fasterxml.jackson.core.JsonProcessingException exception) {
            throw new IllegalStateException("Unable to serialize announcement audience",
                exception);
        }
    }
}
