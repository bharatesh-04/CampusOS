package com.campusos.facilities;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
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

@RestController
@RequestMapping("/api/v1/transport")
public class TransportController {
    private final TenantJdbc tenantJdbc;

    public TransportController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/routes")
    @Transactional(readOnly = true)
    public PageResponse<TransportDtos.RouteResponse> routes(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<TransportDtos.RouteResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, code, name, start_point, end_point, status
            FROM transport_routes
            WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY name LIMIT ? OFFSET ?
            """,
            (rs, row) -> new TransportDtos.RouteResponse(
                rs.getObject("id", UUID.class), rs.getString("code"),
                rs.getString("name"), rs.getString("start_point"),
                rs.getString("end_point"), rs.getString("status")),
            principal.tenantId(), boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM transport_routes WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/routes")
    @Transactional
    public TransportDtos.RouteResponse createRoute(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody TransportDtos.RouteRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO transport_routes
                (id, tenant_id, code, name, start_point, end_point, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.code(), request.name(),
            request.startPoint(), request.endPoint(),
            request.status() == null ? "ACTIVE" : request.status());
        return new TransportDtos.RouteResponse(
            id, request.code(), request.name(), request.startPoint(),
            request.endPoint(), request.status() == null ? "ACTIVE" : request.status());
    }

    @GetMapping("/buses")
    @Transactional(readOnly = true)
    public PageResponse<TransportDtos.BusResponse> buses(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<TransportDtos.BusResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, bus_number, route_id, registration_number, driver_name, capacity, status
            FROM buses
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(bus_number) LIKE ? OR lower(coalesce(driver_name, '')) LIKE ?)
            ORDER BY bus_number LIMIT ? OFFSET ?
            """,
            (rs, row) -> new TransportDtos.BusResponse(
                rs.getObject("id", UUID.class), rs.getString("bus_number"),
                rs.getObject("route_id", UUID.class), rs.getString("registration_number"),
                rs.getString("driver_name"), rs.getInt("capacity"),
                rs.getString("status")),
            principal.tenantId(), search.trim(), pattern, pattern, boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM buses
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(bus_number) LIKE ? OR lower(coalesce(driver_name, '')) LIKE ?)
            """,
            Long.class, principal.tenantId(), search.trim(), pattern, pattern);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/buses")
    @Transactional
    public TransportDtos.BusResponse createBus(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody TransportDtos.BusRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO buses
                (id, tenant_id, bus_number, route_id, registration_number, driver_name, capacity, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.busNumber(), request.routeId(),
            request.registrationNumber(), request.driverName(), request.capacity(),
            request.status() == null ? "IN_SERVICE" : request.status());
        return new TransportDtos.BusResponse(
            id, request.busNumber(), request.routeId(), request.registrationNumber(),
            request.driverName(), request.capacity(),
            request.status() == null ? "IN_SERVICE" : request.status());
    }

    @PutMapping("/buses/{id}")
    @Transactional
    public TransportDtos.BusResponse updateBus(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody TransportDtos.BusRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE buses SET bus_number = ?, route_id = ?, registration_number = ?,
                driver_name = ?, capacity = ?, status = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.busNumber(), request.routeId(), request.registrationNumber(),
            request.driverName(), request.capacity(),
            request.status() == null ? "IN_SERVICE" : request.status(),
            id, principal.tenantId());
        return new TransportDtos.BusResponse(
            id, request.busNumber(), request.routeId(), request.registrationNumber(),
            request.driverName(), request.capacity(),
            request.status() == null ? "IN_SERVICE" : request.status());
    }

    @DeleteMapping("/buses/{id}")
    @Transactional
    public ResponseEntity<Void> deleteBus(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE buses SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }
}
