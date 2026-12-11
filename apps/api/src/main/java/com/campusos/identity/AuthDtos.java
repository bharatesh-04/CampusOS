package com.campusos.identity;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
        @NotBlank String tenantCode,
        @Email @NotBlank String email,
        @NotBlank @Size(min = 8, max = 128) String password
    ) {}

    public record SignupRequest(
        @NotBlank @Size(max = 64) String tenantCode,
        @NotBlank @Size(max = 200) String displayName,
        @Email @NotBlank @Size(max = 320) String email,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotNull SignupRole role
    ) {}

    public enum SignupRole {
        STUDENT,
        FACULTY,
        STAFF,
        GUARDIAN,
        ALUMNI,
        ADMIN
    }

    public record SignupResponse(String message) {}

    public record SignupRequestResponse(
        UUID id,
        String displayName,
        String email,
        String requestedRole,
        Instant createdAt
    ) {}

    public record LoginResponse(
        String accessToken,
        UUID userId,
        UUID tenantId,
        String email,
        java.util.List<String> permissions
    ) {}

    public record RefreshResponse(String accessToken) {}

    public record PasswordResetRequest(@NotBlank @Email String email, @NotBlank String tenantCode) {}

    public record PasswordReset(
        @NotBlank String token,
        @NotBlank @Size(min = 12, max = 128) String newPassword
    ) {}

    public record EmailVerifyRequest(@NotBlank String token) {}

    public record SessionResponse(
        UUID id,
        String deviceName,
        String ipAddress,
        java.time.Instant expiresAt,
        java.time.Instant createdAt
    ) {}
}
