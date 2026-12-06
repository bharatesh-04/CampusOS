package com.campusos.booking;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.sql.Timestamp;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class BookingController {
    private final TenantJdbc tenantJdbc;

    public BookingController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @PostMapping("/rooms/availability")
    @Transactional(readOnly = true)
    public List<BookingDtos.AvailabilityResponse> availability(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody BookingDtos.AvailabilityRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }
        List<BookingDtos.AvailabilityResponse> rooms = tenantJdbc.jdbc().query(
            """
            SELECT r.id, r.code, r.name, r.capacity
            FROM rooms r
            WHERE r.tenant_id = ?
              AND r.deleted_at IS NULL
              AND r.status = 'ACTIVE'
              AND (?::uuid IS NULL OR r.building_id = ?::uuid)
              AND (? IS NULL OR r.capacity >= ?)
              AND (? IS NULL OR r.room_type = ?)
            ORDER BY r.name
            """,
            (rs, row) -> new BookingDtos.AvailabilityResponse(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("name"),
                rs.getInt("capacity"),
                true,
                List.of()),
            principal.tenantId(),
            request.buildingId(), request.buildingId(),
            request.capacity(), request.capacity(),
            request.roomType(), request.roomType());

        List<BookingDtos.AvailabilityResponse> result = new ArrayList<>();
        for (BookingDtos.AvailabilityResponse room : rooms) {
            List<BookingDtos.ConflictResponse> conflicts = tenantJdbc.jdbc().query(
                """
                SELECT id, title, starts_at, ends_at, status
                FROM bookings
                WHERE tenant_id = ? AND room_id = ? AND deleted_at IS NULL
                  AND status IN ('CONFIRMED', 'PENDING')
                  AND tstzrange(starts_at, ends_at, '[)') &&
                      tstzrange(?::timestamptz, ?::timestamptz, '[)')
                ORDER BY starts_at
                """,
                (rs, row) -> new BookingDtos.ConflictResponse(
                    rs.getObject("id", UUID.class),
                    rs.getString("title"),
                    rs.getTimestamp("starts_at").toInstant(),
                    rs.getTimestamp("ends_at").toInstant(),
                    rs.getString("status")),
                principal.tenantId(), room.roomId(),
                Timestamp.from(request.startsAt()), Timestamp.from(request.endsAt()));

            List<BookingDtos.ConflictResponse> maintenance = tenantJdbc.jdbc().query(
                """
                SELECT id, title, starts_at, ends_at, 'MAINTENANCE'::varchar AS status
                FROM maintenance_blocks
                WHERE tenant_id = ? AND room_id = ? AND deleted_at IS NULL
                  AND tstzrange(starts_at, ends_at, '[)') &&
                      tstzrange(?::timestamptz, ?::timestamptz, '[)')
                """,
                (rs, row) -> new BookingDtos.ConflictResponse(
                    rs.getObject("id", UUID.class),
                    rs.getString("title"),
                    rs.getTimestamp("starts_at").toInstant(),
                    rs.getTimestamp("ends_at").toInstant(),
                    rs.getString("status")),
                principal.tenantId(), room.roomId(),
                Timestamp.from(request.startsAt()), Timestamp.from(request.endsAt()));
            List<BookingDtos.ConflictResponse> all = new ArrayList<>(conflicts);
            all.addAll(maintenance);
            result.add(new BookingDtos.AvailabilityResponse(
                room.roomId(), room.roomCode(), room.roomName(),
                room.capacity(), all.isEmpty(), all));
        }
        return result;
    }

    @GetMapping("/bookings")
    @Transactional(readOnly = true)
    public PageResponse<BookingDtos.BookingResponse> bookings(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) UUID roomId,
        @RequestParam(defaultValue = "") String status
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<BookingDtos.BookingResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, room_id, requester_id, title, starts_at, ends_at, status, priority
            FROM bookings
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR room_id = ?::uuid)
              AND (? = '' OR status = ?)
            ORDER BY starts_at DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new BookingDtos.BookingResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("room_id", UUID.class),
                rs.getObject("requester_id", UUID.class),
                rs.getString("title"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getString("status"),
                rs.getInt("priority")),
            principal.tenantId(), roomId, roomId,
            status.toUpperCase(Locale.ROOT),
            status.toUpperCase(Locale.ROOT),
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM bookings
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR room_id = ?::uuid)
              AND (? = '' OR status = ?)
            """,
            Long.class, principal.tenantId(), roomId, roomId,
            status.toUpperCase(Locale.ROOT),
            status.toUpperCase(Locale.ROOT));
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/bookings")
    @Transactional
    public ResponseEntity<BookingDtos.BookingResponse> createBooking(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
        @Valid @RequestBody BookingDtos.BookingRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }

        String requestHash = sha256(request.toString());
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            List<IdempotentBookingResult> existing = tenantJdbc.jdbc().query(
                """
                SELECT request_hash, response_status, response_body
                FROM idempotency_keys
                WHERE tenant_id = ? AND operation = 'CREATE_BOOKING'
                  AND key = ? AND expires_at > now()
                """,
                (rs, row) -> new IdempotentBookingResult(
                    rs.getString("request_hash"),
                    responseFromJson(
                    principal.tenantId(),
                    rs.getString("request_hash"),
                    rs.getString("response_body"))),
                principal.tenantId(), idempotencyKey);
            if (!existing.isEmpty()) {
                if (!existing.getFirst().requestHash().equals(requestHash)) {
                    throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Idempotency key was used with a different request");
                }
                return ResponseEntity.status(HttpStatus.OK)
                    .body(existing.getFirst().booking());
            }
        }

        List<Instant[]> slots = recurrenceSlots(request);
        UUID bookingId = UUID.randomUUID();
        BookingDtos.BookingResponse created = null;
        try {
            for (Instant[] slot : slots) {
                UUID occurrenceId = slots.size() == 1 ? bookingId : UUID.randomUUID();
                Boolean approvalRequired = tenantJdbc.jdbc().query(
                    """
                    SELECT approval_required
                    FROM booking_rules
                    WHERE tenant_id = ? AND enabled = true
                      AND deleted_at IS NULL
                      AND (room_id IS NULL OR room_id = ?)
                    ORDER BY room_id NULLS LAST, priority DESC
                    LIMIT 1
                    """,
                    rs -> rs.next() ? rs.getBoolean("approval_required") : true,
                    principal.tenantId(), request.roomId());
                String status = Boolean.TRUE.equals(approvalRequired)
                    ? "PENDING" : "CONFIRMED";
                tenantJdbc.jdbc().update(
                    """
                    INSERT INTO bookings
                        (id, tenant_id, room_id, requester_id, title, purpose,
                         starts_at, ends_at, status, priority)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    occurrenceId, principal.tenantId(), request.roomId(), principal.id(),
                    request.title(), request.purpose(), Timestamp.from(slot[0]),
                    Timestamp.from(slot[1]), status,
                    request.priority() == null ? 100 : request.priority());

                if (created == null) {
                    created = new BookingDtos.BookingResponse(
                        occurrenceId, request.roomId(), principal.id(),
                        request.title(), slot[0], slot[1], status,
                        request.priority() == null ? 100 : request.priority());
                }

                tenantJdbc.jdbc().update(
                    """
                    INSERT INTO outbox_events
                        (tenant_id, aggregate_type, aggregate_id, event_type,
                         payload, idempotency_key)
                    VALUES (?, 'booking', ?, 'booking.created',
                            cast(? as jsonb), ?)
                    """,
                    principal.tenantId(), occurrenceId,
                    "{\"bookingId\":\"" + occurrenceId + "\",\"status\":\""
                        + status + "\"}",
                    idempotencyKey);

                if (request.recurrence() != null) {
                    tenantJdbc.jdbc().update(
                        """
                        INSERT INTO recurring_rules
                            (tenant_id, booking_id, rrule, dtstart, until_at, timezone)
                        VALUES (?, ?, ?, ?, ?, ?)
                        """,
                        principal.tenantId(), occurrenceId,
                        request.recurrence().rrule(),
                        Timestamp.from(request.startsAt()),
                        request.recurrence().untilAt() == null
                            ? null : Timestamp.from(request.recurrence().untilAt()),
                        request.recurrence().timezone());
                }
            }
        } catch (DuplicateKeyException | org.springframework.dao.DataIntegrityViolationException exception) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "The room is already booked or constrained for one of the requested slots",
                exception);
        }

        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            String body = "{\"id\":\"" + created.id() + "\",\"status\":\""
                + created.status() + "\"}";
            tenantJdbc.jdbc().update(
                """
                INSERT INTO idempotency_keys
                    (tenant_id, actor_id, operation, key, request_hash,
                     response_status, response_body, expires_at)
                VALUES (?, ?, 'CREATE_BOOKING', ?, ?, 201, cast(? as jsonb),
                        now() + interval '24 hours')
                ON CONFLICT (tenant_id, operation, key) DO NOTHING
                """,
                principal.tenantId(), principal.id(), idempotencyKey,
                requestHash, body);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/bookings/{id}/approve")
    @Transactional
    public BookingDtos.BookingResponse approveBooking(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        BookingDtos.BookingResponse booking = tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, room_id, requester_id, title, starts_at, ends_at, priority
            FROM bookings WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            (rs, row) -> new BookingDtos.BookingResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("room_id", UUID.class),
                rs.getObject("requester_id", UUID.class),
                rs.getString("title"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                "CONFIRMED",
                rs.getInt("priority")),
            principal.tenantId(), id);
        tenantJdbc.jdbc().update(
            "UPDATE bookings SET status = 'CONFIRMED', updated_at = now(), "
                + "version = version + 1 WHERE tenant_id = ? AND id = ?",
            principal.tenantId(), id);
        tenantJdbc.jdbc().update(
            """
            INSERT INTO outbox_events
                (tenant_id, aggregate_type, aggregate_id, event_type, payload)
            VALUES (?, 'booking', ?, 'booking.confirmed',
                    cast(? as jsonb))
            """,
            principal.tenantId(), id,
            "{\"bookingId\":\"" + id + "\",\"status\":\"CONFIRMED\"}");
        return booking;
    }

    @PostMapping("/bookings/{id}/check-in")
    @Transactional
    public BookingDtos.BookingResponse checkIn(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE bookings SET checked_in_at = now(), updated_at = now(), "
                + "version = version + 1 "
                + "WHERE tenant_id = ? AND id = ? AND status = 'CONFIRMED'",
            principal.tenantId(), id);
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, room_id, requester_id, title, starts_at, ends_at,
                   status, priority
            FROM bookings WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            (rs, row) -> new BookingDtos.BookingResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("room_id", UUID.class),
                rs.getObject("requester_id", UUID.class),
                rs.getString("title"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getString("status"),
                rs.getInt("priority")),
            principal.tenantId(), id);
    }

    @DeleteMapping("/bookings/{id}")
    @Transactional
    public ResponseEntity<Void> cancelBooking(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        BookingCancelResult result = tenantJdbc.jdbc().queryForObject(
            """
            UPDATE bookings
            SET status = 'CANCELLED', cancelled_at = now(), deleted_at = now(),
                updated_at = now(), version = version + 1
            WHERE tenant_id = ? AND id = ? AND status IN ('PENDING', 'CONFIRMED')
            RETURNING room_id, starts_at, ends_at
            """,
            (rs, row) -> new BookingCancelResult(
                rs.getObject("room_id", UUID.class),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant()),
            principal.tenantId(), id);
        promoteWaitlist(principal.tenantId(), result.roomId(),
            result.startsAt(), result.endsAt());
        tenantJdbc.jdbc().update(
            """
            INSERT INTO outbox_events
                (tenant_id, aggregate_type, aggregate_id, event_type, payload)
            VALUES (?, 'booking', ?, 'booking.cancelled', cast(? as jsonb))
            """,
            principal.tenantId(), id,
            "{\"bookingId\":\"" + id + "\",\"status\":\"CANCELLED\"}");
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/bookings/waitlist")
    @Transactional
    public BookingDtos.WaitlistResponse joinWaitlist(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody BookingDtos.WaitlistRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.endsAt().isAfter(request.startsAt())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "endsAt must be after startsAt");
        }
        Integer position = tenantJdbc.jdbc().queryForObject(
            """
            SELECT coalesce(max(position), 0) + 1
            FROM waitlist_entries
            WHERE tenant_id = ? AND room_id = ?
              AND starts_at = ? AND ends_at = ? AND promoted_at IS NULL
            """,
            Integer.class, principal.tenantId(), request.roomId(),
            Timestamp.from(request.startsAt()), Timestamp.from(request.endsAt()));
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO waitlist_entries
                (id, tenant_id, room_id, requester_id, starts_at, ends_at, position)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.roomId(), principal.id(),
            Timestamp.from(request.startsAt()), Timestamp.from(request.endsAt()),
            position);
        return new BookingDtos.WaitlistResponse(
            id, request.roomId(), position,
            request.startsAt(), request.endsAt());
    }

    @PostMapping("/equipment-loans")
    @Transactional
    public BookingDtos.LoanResponse issueLoan(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody BookingDtos.LoanRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        if (!request.dueAt().isAfter(Instant.now())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "dueAt must be in the future");
        }
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO equipment_loans
                (id, tenant_id, equipment_id, borrower_id, issued_by, due_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.equipmentId(),
            request.borrowerId(), principal.id(), Timestamp.from(request.dueAt()));
        tenantJdbc.jdbc().update(
            "UPDATE equipment SET status = 'ON_LOAN', updated_at = now(), "
                + "version = version + 1 WHERE id = ? AND tenant_id = ?",
            request.equipmentId(), principal.tenantId());
        return new BookingDtos.LoanResponse(
            id, request.equipmentId(), request.borrowerId(),
            Instant.now(), request.dueAt(), null, "ISSUED");
    }

    @PostMapping("/equipment-loans/{id}/return")
    @Transactional
    public BookingDtos.LoanResponse returnLoan(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID equipmentId = tenantJdbc.jdbc().queryForObject(
            """
            UPDATE equipment_loans
            SET status = 'RETURNED', returned_at = now(), returned_to = ?,
                updated_at = now(), version = version + 1
            WHERE tenant_id = ? AND id = ? AND returned_at IS NULL
            RETURNING equipment_id
            """,
            UUID.class, principal.id(), principal.tenantId(), id);
        tenantJdbc.jdbc().update(
            "UPDATE equipment SET status = 'AVAILABLE', updated_at = now(), "
                + "version = version + 1 WHERE id = ? AND tenant_id = ?",
            equipmentId, principal.tenantId());
        return tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, equipment_id, borrower_id, issued_at, due_at,
                   returned_at, status
            FROM equipment_loans
            WHERE tenant_id = ? AND id = ?
            """,
            (rs, row) -> new BookingDtos.LoanResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("equipment_id", UUID.class),
                rs.getObject("borrower_id", UUID.class),
                rs.getTimestamp("issued_at").toInstant(),
                rs.getTimestamp("due_at").toInstant(),
                rs.getTimestamp("returned_at").toInstant(),
                rs.getString("status")),
            principal.tenantId(), id);
    }

    private void promoteWaitlist(
        UUID tenantId,
        UUID roomId,
        Instant startsAt,
        Instant endsAt
    ) {
        try {
            UUID requesterId = tenantJdbc.jdbc().queryForObject(
                """
                SELECT requester_id FROM waitlist_entries
                WHERE tenant_id = ? AND room_id = ? AND starts_at = ? AND ends_at = ?
                  AND promoted_at IS NULL AND deleted_at IS NULL
                ORDER BY position LIMIT 1
                """,
                UUID.class, tenantId, roomId,
                Timestamp.from(startsAt), Timestamp.from(endsAt));
            UUID bookingId = UUID.randomUUID();
            tenantJdbc.jdbc().update(
                """
                INSERT INTO bookings
                    (id, tenant_id, room_id, requester_id, title, starts_at, ends_at,
                     status)
                VALUES (?, ?, ?, ?, 'Waitlist booking', ?, ?, 'PENDING')
                """,
                bookingId, tenantId, roomId, requesterId,
                Timestamp.from(startsAt), Timestamp.from(endsAt));
            tenantJdbc.jdbc().update(
                """
                UPDATE waitlist_entries SET promoted_at = now(), updated_at = now()
                WHERE tenant_id = ? AND room_id = ? AND requester_id = ?
                  AND starts_at = ? AND ends_at = ?
                  AND promoted_at IS NULL
                """,
                tenantId, roomId, requesterId,
                Timestamp.from(startsAt), Timestamp.from(endsAt));
        } catch (EmptyResultDataAccessException ignored) {
            return;
        }
    }

    private List<Instant[]> recurrenceSlots(BookingDtos.BookingRequest request) {
        Instant durationStart = request.startsAt();
        Instant durationEnd = request.endsAt();
        long durationMillis = java.time.Duration.between(
            durationStart, durationEnd).toMillis();
        if (request.recurrence() == null) {
            return List.of(new Instant[]{durationStart, durationEnd});
        }
        ZoneId zone;
        try {
            zone = ZoneId.of(request.recurrence().timezone());
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Invalid IANA timezone");
        }
        String rrule = request.recurrence().rrule().trim().toUpperCase(Locale.ROOT);
        int interval = 1;
        int count = 52;
        for (String rulePart : rrule.split(";")) {
            if (rulePart.startsWith("INTERVAL=")) {
                interval = parsePositive(rulePart.substring("INTERVAL=".length()), "INTERVAL");
            } else if (rulePart.startsWith("COUNT=")) {
                count = parsePositive(rulePart.substring("COUNT=".length()), "COUNT");
            }
        }
        Instant until = request.recurrence().untilAt();
        if (rrule.startsWith("FREQ=") && rrule.contains("FREQ=DAILY")) {
            return generateSlots(durationStart, durationMillis, interval, count, until,
                ChronoUnit.DAYS, zone);
        }
        if (rrule.startsWith("FREQ=") && rrule.contains("FREQ=WEEKLY")) {
            return generateSlots(durationStart, durationMillis, interval, count, until,
                ChronoUnit.WEEKS, zone);
        }
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "Recurrence must use FREQ=DAILY or FREQ=WEEKLY");
    }

    private List<Instant[]> generateSlots(
        Instant startsAt,
        long durationMillis,
        int interval,
        int count,
        Instant until,
        ChronoUnit unit,
        ZoneId zone
    ) {
        ZonedDateTime cursor = ZonedDateTime.ofInstant(startsAt, zone);
        List<Instant[]> slots = new ArrayList<>();
        int boundedCount = Math.min(count, 366);
        for (int index = 0; index < boundedCount; index++) {
            Instant slotStart = cursor.toInstant();
            if (until != null && slotStart.isAfter(until)) {
                break;
            }
            slots.add(new Instant[]{
                slotStart,
                slotStart.plusMillis(durationMillis)
            });
            cursor = unit == ChronoUnit.DAYS
                ? cursor.plusDays(interval)
                : cursor.plusWeeks(interval);
        }
        return slots;
    }

    private int parsePositive(String value, String name) {
        try {
            int parsed = Integer.parseInt(value);
            if (parsed < 1) {
                throw new NumberFormatException();
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, name + " must be a positive integer");
        }
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(
                digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private BookingDtos.BookingResponse responseFromJson(
        UUID tenantId,
        String requestHash,
        String json
    ) {
        java.util.regex.Matcher matcher = java.util.regex.Pattern
            .compile("\"id\":\"([^\"]+)\"")
            .matcher(json);
        if (!matcher.find()) {
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Stored idempotency response is invalid");
        }
        UUID bookingId = UUID.fromString(matcher.group(1));
        BookingDtos.BookingResponse booking = tenantJdbc.jdbc().queryForObject(
            """
            SELECT id, room_id, requester_id, title, starts_at, ends_at,
                   status, priority
            FROM bookings
            WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            (rs, row) -> new BookingDtos.BookingResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("room_id", UUID.class),
                rs.getObject("requester_id", UUID.class),
                rs.getString("title"),
                rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(),
                rs.getString("status"),
                rs.getInt("priority")),
            tenantId,
            bookingId);
        return new BookingDtos.BookingResponse(
            booking.id(),
            booking.roomId(),
            booking.requesterId(),
            booking.title(),
            booking.startsAt(),
            booking.endsAt(),
            booking.status(),
            booking.priority());
    }

    private record BookingCancelResult(
        UUID roomId,
        Instant startsAt,
        Instant endsAt
    ) {}

    private record IdempotentBookingResult(
        String requestHash,
        BookingDtos.BookingResponse booking
    ) {}

}
