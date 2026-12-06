package com.campusos.facilities;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.UUID;

public final class FacilityDtos {
    private FacilityDtos() {}

    public record BuildingRequest(
        @NotBlank String code,
        @NotBlank String name,
        String address,
        java.math.BigDecimal latitude,
        java.math.BigDecimal longitude
    ) {}

    public record BuildingResponse(
        UUID id,
        String code,
        String name,
        String address
    ) {}

    public record RoomRequest(
        UUID buildingId,
        @NotBlank String code,
        @NotBlank String name,
        @NotBlank String roomType,
        @Min(1) int capacity,
        Integer floor,
        String status,
        java.util.Map<String, Object> features
    ) {}

    public record RoomResponse(
        UUID id,
        UUID buildingId,
        String code,
        String name,
        String roomType,
        int capacity,
        Integer floor,
        String status
    ) {}

    public record EquipmentRequest(
        UUID roomId,
        @NotBlank String assetTag,
        @NotBlank String name,
        @NotBlank String category,
        String status
    ) {}

    public record EquipmentResponse(
        UUID id,
        UUID roomId,
        String assetTag,
        String name,
        String category,
        String status
    ) {}

    public record MaintenanceRequest(
        UUID roomId,
        UUID equipmentId,
        @NotBlank String title,
        String description,
        String priority
    ) {}

    public record MaintenanceResponse(
        UUID id,
        UUID roomId,
        UUID equipmentId,
        String title,
        String status,
        String priority,
        Instant openedAt
    ) {}
}
