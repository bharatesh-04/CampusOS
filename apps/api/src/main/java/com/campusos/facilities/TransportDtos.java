package com.campusos.facilities;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

public final class TransportDtos {
    private TransportDtos() {}

    public record RouteRequest(
        @NotBlank String code,
        @NotBlank String name,
        String startPoint,
        String endPoint,
        String status
    ) {}

    public record RouteResponse(
        UUID id, String code, String name, String startPoint, String endPoint, String status
    ) {}

    public record BusRequest(
        @NotBlank String busNumber,
        UUID routeId,
        String registrationNumber,
        String driverName,
        @Min(1) int capacity,
        String status
    ) {}

    public record BusResponse(
        UUID id, String busNumber, UUID routeId, String registrationNumber,
        String driverName, int capacity, String status
    ) {}
}
