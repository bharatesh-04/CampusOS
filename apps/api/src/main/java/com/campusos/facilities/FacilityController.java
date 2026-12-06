package com.campusos.facilities;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.sql.Timestamp;
import java.time.Instant;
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
@RequestMapping("/api/v1")
public class FacilityController {
    private final TenantJdbc tenantJdbc;

    public FacilityController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/buildings")
    @Transactional(readOnly = true)
    public PageResponse<FacilityDtos.BuildingResponse> buildings(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<FacilityDtos.BuildingResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, code, name, address
            FROM buildings
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(code) LIKE ? OR lower(name) LIKE ?)
            ORDER BY name LIMIT ? OFFSET ?
            """,
            (rs, row) -> new FacilityDtos.BuildingResponse(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("name"),
                rs.getString("address")),
            principal.tenantId(), search.trim(), pattern, pattern,
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM buildings
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(code) LIKE ? OR lower(name) LIKE ?)
            """,
            Long.class, principal.tenantId(), search.trim(), pattern, pattern);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/buildings")
    @Transactional
    public FacilityDtos.BuildingResponse createBuilding(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody FacilityDtos.BuildingRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO buildings
                (id, tenant_id, code, name, address, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.code(), request.name(),
            request.address(), request.latitude(), request.longitude());
        return new FacilityDtos.BuildingResponse(
            id, request.code(), request.name(), request.address());
    }

    @PutMapping("/buildings/{id}")
    @Transactional
    public FacilityDtos.BuildingResponse updateBuilding(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody FacilityDtos.BuildingRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE buildings SET code = ?, name = ?, address = ?, latitude = ?,
                   longitude = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.code(), request.name(), request.address(),
            request.latitude(), request.longitude(), id, principal.tenantId());
        return new FacilityDtos.BuildingResponse(
            id, request.code(), request.name(), request.address());
    }

    @DeleteMapping("/buildings/{id}")
    @Transactional
    public ResponseEntity<Void> deleteBuilding(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE buildings SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/rooms")
    @Transactional(readOnly = true)
    public PageResponse<FacilityDtos.RoomResponse> rooms(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(required = false) UUID buildingId,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<FacilityDtos.RoomResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, building_id, code, name, room_type, capacity, floor, status
            FROM rooms
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR building_id = ?::uuid)
              AND (? = '' OR lower(code) LIKE ? OR lower(name) LIKE ?)
            ORDER BY name LIMIT ? OFFSET ?
            """,
            (rs, row) -> new FacilityDtos.RoomResponse(
                rs.getObject("id", UUID.class),
                rs.getObject("building_id", UUID.class),
                rs.getString("code"), rs.getString("name"),
                rs.getString("room_type"), rs.getInt("capacity"),
                (Integer) rs.getObject("floor"), rs.getString("status")),
            principal.tenantId(), buildingId, buildingId, search.trim(),
            pattern, pattern, boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM rooms
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (?::uuid IS NULL OR building_id = ?::uuid)
              AND (? = '' OR lower(code) LIKE ? OR lower(name) LIKE ?)
            """,
            Long.class, principal.tenantId(), buildingId, buildingId,
            search.trim(), pattern, pattern);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/rooms")
    @Transactional
    public FacilityDtos.RoomResponse createRoom(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody FacilityDtos.RoomRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO rooms
                (id, tenant_id, building_id, code, name, room_type, capacity,
                 floor, status, features)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, cast(? as jsonb))
            """,
            id, principal.tenantId(), request.buildingId(), request.code(),
            request.name(), request.roomType(), request.capacity(), request.floor(),
            request.status() == null ? "ACTIVE" : request.status(),
            request.features() == null
                ? "{}" : com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                    .valueToTree(request.features()).toString());
        return new FacilityDtos.RoomResponse(
            id, request.buildingId(), request.code(), request.name(),
            request.roomType(), request.capacity(), request.floor(),
            request.status() == null ? "ACTIVE" : request.status());
    }

    @PutMapping("/rooms/{id}")
    @Transactional
    public FacilityDtos.RoomResponse updateRoom(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody FacilityDtos.RoomRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE rooms SET building_id = ?, code = ?, name = ?, room_type = ?,
                   capacity = ?, floor = ?, status = ?, updated_at = now(),
                   version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.buildingId(), request.code(), request.name(), request.roomType(),
            request.capacity(), request.floor(),
            request.status() == null ? "ACTIVE" : request.status(),
            id, principal.tenantId());
        return new FacilityDtos.RoomResponse(
            id, request.buildingId(), request.code(), request.name(),
            request.roomType(), request.capacity(), request.floor(),
            request.status() == null ? "ACTIVE" : request.status());
    }

    @DeleteMapping("/rooms/{id}")
    @Transactional
    public ResponseEntity<Void> deleteRoom(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE rooms SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/equipment")
    @Transactional(readOnly = true)
    public PageResponse<FacilityDtos.EquipmentResponse> equipment(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<FacilityDtos.EquipmentResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, room_id, asset_tag, name, category, status
            FROM equipment
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(asset_tag) LIKE ? OR lower(name) LIKE ?)
            ORDER BY name LIMIT ? OFFSET ?
            """,
            (rs, row) -> new FacilityDtos.EquipmentResponse(
                rs.getObject("id", UUID.class), rs.getObject("room_id", UUID.class),
                rs.getString("asset_tag"), rs.getString("name"),
                rs.getString("category"), rs.getString("status")),
            principal.tenantId(), search.trim(), pattern, pattern,
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM equipment WHERE tenant_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/equipment")
    @Transactional
    public FacilityDtos.EquipmentResponse createEquipment(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody FacilityDtos.EquipmentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO equipment
                (id, tenant_id, room_id, asset_tag, name, category, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.roomId(), request.assetTag(),
            request.name(), request.category(),
            request.status() == null ? "AVAILABLE" : request.status());
        return new FacilityDtos.EquipmentResponse(
            id, request.roomId(), request.assetTag(), request.name(),
            request.category(),
            request.status() == null ? "AVAILABLE" : request.status());
    }

    @PutMapping("/equipment/{id}")
    @Transactional
    public FacilityDtos.EquipmentResponse updateEquipment(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody FacilityDtos.EquipmentRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE equipment SET room_id = ?, asset_tag = ?, name = ?, category = ?,
                   status = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.roomId(), request.assetTag(), request.name(),
            request.category(),
            request.status() == null ? "AVAILABLE" : request.status(),
            id, principal.tenantId());
        return new FacilityDtos.EquipmentResponse(
            id, request.roomId(), request.assetTag(), request.name(),
            request.category(),
            request.status() == null ? "AVAILABLE" : request.status());
    }

    @DeleteMapping("/equipment/{id}")
    @Transactional
    public ResponseEntity<Void> deleteEquipment(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE equipment SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/maintenance-tickets")
    @Transactional
    public FacilityDtos.MaintenanceResponse createMaintenance(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody FacilityDtos.MaintenanceRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO maintenance_tickets
                (id, tenant_id, room_id, equipment_id, reported_by, title,
                 description, status, priority)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)
            """,
            id, principal.tenantId(), request.roomId(), request.equipmentId(),
            principal.id(), request.title(), request.description(),
            request.priority() == null ? "MEDIUM" : request.priority());
        return new FacilityDtos.MaintenanceResponse(
            id, request.roomId(), request.equipmentId(), request.title(),
            "OPEN", request.priority() == null ? "MEDIUM" : request.priority(),
            Instant.now());
    }
}
