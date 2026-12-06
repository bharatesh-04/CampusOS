package com.campusos.activities;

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
import org.springframework.web.bind.annotation.DeleteMapping;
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
public class ActivitiesController {
    private final TenantJdbc tenantJdbc;

    public ActivitiesController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/events")
    @Transactional(readOnly = true)
    public PageResponse<ActivitiesDtos.EventResponse> events(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String status
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<ActivitiesDtos.EventResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, organizer_id, title, description, starts_at, ends_at,
                   room_id, capacity, status
            FROM events
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR status = ?)
            ORDER BY starts_at DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new ActivitiesDtos.EventResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("organizer_id", UUID.class),
                rs.getString("title"),
                rs.getString("description"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getObject("room_id", UUID.class),
                (Integer) rs.getObject("capacity"),
                rs.getString("status")),
            principal.tenantId(), status.toUpperCase(), status.toUpperCase(),
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM events
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR status = ?)
            """,
            Long.class, principal.tenantId(),
            status.toUpperCase(), status.toUpperCase());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/events")
    @Transactional
    public ActivitiesDtos.EventResponse createEvent(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody ActivitiesDtos.EventRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO events
                (id, tenant_id, organizer_id, title, description, starts_at,
                 ends_at, room_id, capacity, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT')
            """,
            id, principal.tenantId(), principal.id(), request.title(),
            request.description(), Timestamp.from(request.startsAt()),
            Timestamp.from(request.endsAt()), request.roomId(), request.capacity());
        return new ActivitiesDtos.EventResponse(
            id, principal.id(), request.title(), request.description(),
            request.startsAt(), request.endsAt(), request.roomId(),
            request.capacity(), "DRAFT");
    }

    @PutMapping("/events/{id}")
    @Transactional
    public ActivitiesDtos.EventResponse updateEvent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody ActivitiesDtos.EventRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE events SET title = ?, description = ?, starts_at = ?,
                   ends_at = ?, room_id = ?, capacity = ?, updated_at = now(),
                   version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.title(), request.description(), Timestamp.from(request.startsAt()),
            Timestamp.from(request.endsAt()), request.roomId(), request.capacity(),
            id, principal.tenantId());
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, organizer_id, title, description, starts_at, ends_at,
                   room_id, capacity, status
            FROM events WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            (rs, row) -> new ActivitiesDtos.EventResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("organizer_id", UUID.class),
                rs.getString("title"),
                rs.getString("description"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getObject("room_id", UUID.class),
                (Integer) rs.getObject("capacity"),
                rs.getString("status")),
            principal.tenantId(), id);
    }

    @PostMapping("/events/{id}/publish")
    @Transactional
    public ActivitiesDtos.EventResponse publishEvent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE events SET status = 'PUBLISHED', updated_at = now(), "
                + "version = version + 1 "
                + "WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL",
            principal.tenantId(), id);
        return eventById(principal, id);
    }

    @DeleteMapping("/events/{id}")
    @Transactional
    public ResponseEntity<Void> deleteEvent(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE events SET status = 'CANCELLED', deleted_at = now(), "
                + "updated_at = now() WHERE tenant_id = ? AND id = ?",
            principal.tenantId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/events/{id}/register")
    @Transactional
    public ActivitiesDtos.RegistrationResponse register(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        Integer capacity = tenantJdbc.jdbc().queryForObject(
            "SELECT capacity FROM events WHERE tenant_id = ? AND id = ?",
            Integer.class, principal.tenantId(), id);
        Integer registered = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM event_registrations "
                + "WHERE tenant_id = ? AND event_id = ? AND status = 'REGISTERED'",
            Integer.class, principal.tenantId(), id);
        String status = capacity != null && registered >= capacity
            ? "WAITLISTED" : "REGISTERED";
        UUID registrationId = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO event_registrations
                (id, tenant_id, event_id, user_id, status)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (tenant_id, event_id, user_id) DO UPDATE
            SET status = EXCLUDED.status, updated_at = now()
            """,
            registrationId, principal.tenantId(), id, principal.id(), status);
        return new ActivitiesDtos.RegistrationResponse(
            registrationId, id, principal.id(), status);
    }

    @PostMapping("/events/{id}/registrations/{registrationId}/check-in")
    @Transactional
    public ResponseEntity<Void> checkInEventRegistration(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @PathVariable UUID registrationId
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE event_registrations
            SET status = 'ATTENDED', checked_in_at = now(), updated_at = now()
            WHERE tenant_id = ? AND event_id = ? AND id = ?
            """,
            principal.tenantId(), id, registrationId);
        return ResponseEntity.noContent().build();
    }

    private ActivitiesDtos.EventResponse eventById(
        UserPrincipal principal,
        UUID id
    ) {
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, organizer_id, title, description, starts_at, ends_at,
                   room_id, capacity, status
            FROM events WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            (rs, row) -> new ActivitiesDtos.EventResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("organizer_id", UUID.class),
                rs.getString("title"),
                rs.getString("description"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getObject("room_id", UUID.class),
                (Integer) rs.getObject("capacity"),
                rs.getString("status")),
            principal.tenantId(), id);
    }
}
