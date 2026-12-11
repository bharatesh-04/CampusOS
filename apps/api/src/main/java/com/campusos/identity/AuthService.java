package com.campusos.identity;

import com.campusos.identity.AuthDtos.EmailVerifyRequest;
import com.campusos.identity.AuthDtos.LoginRequest;
import com.campusos.identity.AuthDtos.LoginResponse;
import com.campusos.identity.AuthDtos.PasswordReset;
import com.campusos.identity.AuthDtos.PasswordResetRequest;
import com.campusos.identity.AuthDtos.SessionResponse;
import com.campusos.identity.AuthDtos.SignupRequest;
import com.campusos.identity.AuthDtos.SignupRequestResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private final JdbcTemplate jdbcTemplate;
    private final JwtService jwtService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder(12);
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(JdbcTemplate jdbcTemplate, JwtService jwtService) {
        this.jdbcTemplate = jdbcTemplate;
        this.jwtService = jwtService;
    }

    @Transactional
    public boolean signup(SignupRequest request) {
        UUID tenantId = jdbcTemplate.queryForObject(
            "SELECT id FROM tenants WHERE code = ? AND deleted_at IS NULL AND status = 'ACTIVE'",
            UUID.class,
            request.tenantCode().trim().toUpperCase(Locale.ROOT)
        );
        setTenantContext(tenantId);

        UUID userId = UUID.randomUUID();
        boolean requiresApproval = request.role() == AuthDtos.SignupRole.ADMIN;
        jdbcTemplate.update(
            """
            INSERT INTO users (id, tenant_id, email, display_name, password_hash, status)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            userId,
            tenantId,
            request.email().trim().toLowerCase(Locale.ROOT),
            request.displayName().trim(),
            passwordEncoder.encode(request.password()),
            requiresApproval ? "INVITED" : "ACTIVE"
        );
        jdbcTemplate.update(
            """
            INSERT INTO signup_requests (tenant_id, user_id, requested_role, status, reviewed_at)
            VALUES (?, ?, ?, ?, CASE WHEN ? THEN NULL ELSE now() END)
            """,
            tenantId,
            userId,
            request.role().name(),
            requiresApproval ? "PENDING" : "AUTO_APPROVED",
            requiresApproval
        );
        if (!requiresApproval) {
            UUID roleId = ensureSignupRole(tenantId, request.role().name());
            jdbcTemplate.update(
                """
                INSERT INTO role_assignments (tenant_id, user_id, role_id)
                VALUES (?, ?, ?)
                ON CONFLICT (tenant_id, user_id, role_id) DO NOTHING
                """,
                tenantId,
                userId,
                roleId
            );
        }
        return requiresApproval;
    }

    @Transactional(readOnly = true)
    public List<SignupRequestResponse> pendingSignupRequests(UUID tenantId) {
        setTenantContext(tenantId);
        return jdbcTemplate.query(
            """
            SELECT sr.id, u.display_name, u.email, sr.requested_role, sr.created_at
            FROM signup_requests sr
            JOIN users u ON u.id = sr.user_id AND u.tenant_id = sr.tenant_id
            WHERE sr.tenant_id = ? AND sr.status = 'PENDING'
            ORDER BY sr.created_at
            """,
            (resultSet, rowNum) -> new SignupRequestResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("display_name"),
                resultSet.getString("email"),
                resultSet.getString("requested_role"),
                resultSet.getTimestamp("created_at").toInstant()
            ),
            tenantId
        );
    }

    @Transactional
    public void approveSignup(UUID tenantId, UUID reviewerId, UUID requestId) {
        setTenantContext(tenantId);
        SignupReviewRow signup = loadPendingSignup(tenantId, requestId);
        UUID roleId = ensureSignupRole(tenantId, signup.requestedRole());
        jdbcTemplate.update(
            """
            INSERT INTO role_assignments (tenant_id, user_id, role_id, assigned_by)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (tenant_id, user_id, role_id) DO NOTHING
            """,
            tenantId,
            signup.userId(),
            roleId,
            reviewerId
        );
        if ("ADMIN".equals(signup.requestedRole())) {
            jdbcTemplate.update(
                """
                INSERT INTO role_permissions (tenant_id, role_id, permission_code)
                SELECT ?, ?, code FROM permissions
                WHERE code <> 'PLATFORM.TENANTS.MANAGE'
                ON CONFLICT (tenant_id, role_id, permission_code) DO NOTHING
                """,
                tenantId,
                roleId
            );
        }
        int activated = jdbcTemplate.update(
            "UPDATE users SET status = 'ACTIVE', updated_at = now() "
                + "WHERE tenant_id = ? AND id = ? AND status = 'INVITED'",
            tenantId,
            signup.userId()
        );
        if (activated != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Signup account is no longer pending");
        }
        jdbcTemplate.update(
            """
            UPDATE signup_requests
            SET status = 'APPROVED', reviewed_by = ?, reviewed_at = now(), updated_at = now()
            WHERE tenant_id = ? AND id = ? AND status = 'PENDING'
            """,
            reviewerId,
            tenantId,
            requestId
        );
    }

    @Transactional
    public void rejectSignup(UUID tenantId, UUID reviewerId, UUID requestId) {
        setTenantContext(tenantId);
        SignupReviewRow signup = loadPendingSignup(tenantId, requestId);
        int disabled = jdbcTemplate.update(
            "UPDATE users SET status = 'DISABLED', updated_at = now() "
                + "WHERE tenant_id = ? AND id = ? AND status = 'INVITED'",
            tenantId,
            signup.userId()
        );
        if (disabled != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Signup account is no longer pending");
        }
        jdbcTemplate.update(
            """
            UPDATE signup_requests
            SET status = 'REJECTED', reviewed_by = ?, reviewed_at = now(), updated_at = now()
            WHERE tenant_id = ? AND id = ? AND status = 'PENDING'
            """,
            reviewerId,
            tenantId,
            requestId
        );
    }

    private SignupReviewRow loadPendingSignup(UUID tenantId, UUID requestId) {
        try {
            return jdbcTemplate.queryForObject(
                """
                SELECT user_id, requested_role
                FROM signup_requests
                WHERE tenant_id = ? AND id = ? AND status = 'PENDING'
                FOR UPDATE
                """,
                (resultSet, rowNum) -> new SignupReviewRow(
                    resultSet.getObject("user_id", UUID.class),
                    resultSet.getString("requested_role")
                ),
                tenantId,
                requestId
            );
        } catch (org.springframework.dao.EmptyResultDataAccessException exception) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Signup request is not pending or does not exist"
            );
        }
    }

    private UUID ensureSignupRole(UUID tenantId, String requestedRole) {
        String roleCode = "SELF_REGISTERED_" + requestedRole;
        String roleName = "ADMIN".equals(requestedRole)
            ? "Campus Administrator"
            : "Self-registered " + requestedRole.toLowerCase(Locale.ROOT);
        jdbcTemplate.update(
            """
            INSERT INTO roles (tenant_id, code, name, description)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (tenant_id, code) DO NOTHING
            """,
            tenantId,
            roleCode,
            roleName,
            "Role used for approved or self-service signup accounts"
        );
        return jdbcTemplate.queryForObject(
            "SELECT id FROM roles WHERE tenant_id = ? AND code = ? AND deleted_at IS NULL",
            UUID.class,
            tenantId,
            roleCode
        );
    }

    @Transactional
    public LoginResult login(LoginRequest request, String deviceName, String ipAddress, String userAgent) {
        UUID tenantId = jdbcTemplate.queryForObject(
            "SELECT id FROM tenants WHERE code = ? AND deleted_at IS NULL",
            UUID.class,
            request.tenantCode()
        );
        setTenantContext(tenantId);

        UserRow user = jdbcTemplate.queryForObject(
            """
            SELECT id, email, password_hash, status, failed_login_count, locked_until
            FROM users
            WHERE tenant_id = ? AND lower(email) = lower(?)
            """,
            (resultSet, rowNum) -> new UserRow(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("email"),
                resultSet.getString("password_hash"),
                resultSet.getString("status"),
                resultSet.getInt("failed_login_count"),
                resultSet.getTimestamp("locked_until")
                    == null ? null : resultSet.getTimestamp("locked_until").toInstant()
            ),
            tenantId,
            request.email()
        );

        if (user.lockedUntil() != null && user.lockedUntil().isAfter(Instant.now())) {
            recordLoginAttempt(tenantId, request.email(), ipAddress, false);
            throw new AuthenticationException("Account temporarily locked");
        }
        if (!"ACTIVE".equals(user.status())
            || user.passwordHash() == null
            || !passwordEncoder.matches(request.password(), user.passwordHash())) {
            int failures = user.failedLoginCount() + 1;
            jdbcTemplate.update(
                "UPDATE users SET failed_login_count = ?, locked_until = ?, updated_at = now() "
                    + "WHERE id = ?",
                failures,
                failures >= 5 ? java.sql.Timestamp.from(Instant.now().plus(15, ChronoUnit.MINUTES)) : null,
                user.id()
            );
            recordLoginAttempt(tenantId, request.email(), ipAddress, false);
            throw new AuthenticationException("Invalid tenant, email or password");
        }

        jdbcTemplate.update(
            "UPDATE users SET failed_login_count = 0, locked_until = NULL, "
                + "last_login_at = now(), updated_at = now() WHERE id = ?",
            user.id()
        );
        recordLoginAttempt(tenantId, request.email(), ipAddress, true);

        String refreshToken = generateOpaqueToken();
        UUID refreshId = UUID.randomUUID();
        UUID familyId = UUID.randomUUID();
        jdbcTemplate.update(
            """
            INSERT INTO refresh_tokens
                (id, tenant_id, user_id, token_hash, family_id, device_name,
                 ip_address, user_agent, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, cast(? as inet), ?, ?)
            """,
            refreshId,
            tenantId,
            user.id(),
            sha256(refreshToken),
            familyId,
            truncate(deviceName, 200),
            ipAddress,
            truncate(userAgent, 500),
            java.sql.Timestamp.from(Instant.now().plus(30, ChronoUnit.DAYS))
        );

        List<String> permissions = jdbcTemplate.queryForList(
            """
            SELECT DISTINCT rp.permission_code
            FROM role_assignments ra
            JOIN role_permissions rp ON rp.role_id = ra.role_id
                AND rp.tenant_id = ra.tenant_id
            WHERE ra.tenant_id = ? AND ra.user_id = ?
              AND ra.deleted_at IS NULL
              AND (ra.expires_at IS NULL OR ra.expires_at > now())
            """,
            String.class,
            tenantId,
            user.id()
        );

        audit(tenantId, user.id(), "AUTH.LOGIN", "user", user.id(),
            null, "{\"result\":\"success\"}");
        String accessToken = jwtService.createAccessToken(user.id(), tenantId, user.email());
        return new LoginResult(
            accessToken,
            refreshToken,
            refreshId,
            new LoginResponse(accessToken, user.id(), tenantId, user.email(), permissions)
        );
    }

    @Transactional
    public RefreshResult refresh(String refreshToken, UUID tenantId) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new AuthenticationException("Refresh token required");
        }
        setTenantContext(tenantId);
        RefreshRow row = jdbcTemplate.queryForObject(
            """
            SELECT rt.id, rt.tenant_id, rt.user_id, rt.family_id, rt.expires_at,
                   rt.revoked_at, u.email
            FROM refresh_tokens rt
            JOIN users u ON u.id = rt.user_id AND u.tenant_id = rt.tenant_id
            WHERE rt.token_hash = ?
            """,
            (resultSet, rowNum) -> new RefreshRow(
                resultSet.getObject("id", UUID.class),
                resultSet.getObject("tenant_id", UUID.class),
                resultSet.getObject("user_id", UUID.class),
                resultSet.getObject("family_id", UUID.class),
                resultSet.getTimestamp("expires_at").toInstant(),
                resultSet.getTimestamp("revoked_at") == null
                    ? null : resultSet.getTimestamp("revoked_at").toInstant(),
                resultSet.getString("email")
            ),
            sha256(refreshToken)
        );
        if (!tenantId.equals(row.tenantId())) {
            throw new AuthenticationException("Tenant mismatch");
        }

        if (row.revokedAt() != null || row.expiresAt().isBefore(Instant.now())) {
            throw new AuthenticationException("Refresh token is not active");
        }

        jdbcTemplate.update(
            "UPDATE refresh_tokens SET revoked_at = now(), updated_at = now() WHERE id = ?",
            row.id()
        );
        String replacementToken = generateOpaqueToken();
        UUID replacementId = UUID.randomUUID();
        jdbcTemplate.update(
            """
            INSERT INTO refresh_tokens
                (id, tenant_id, user_id, token_hash, family_id, expires_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            replacementId,
            row.tenantId(),
            row.userId(),
            sha256(replacementToken),
            row.familyId(),
            java.sql.Timestamp.from(Instant.now().plus(30, ChronoUnit.DAYS))
        );
        jdbcTemplate.update(
            "UPDATE refresh_tokens SET replaced_by = ? WHERE id = ?",
            replacementId,
            row.id()
        );
        String accessToken = jwtService.createAccessToken(
            row.userId(),
            row.tenantId(),
            row.email()
        );
        audit(row.tenantId(), row.userId(), "AUTH.REFRESH", "refresh_token",
            row.id(), null, "{}");
        return new RefreshResult(accessToken, replacementToken);
    }

    @Transactional
    public void revokeRefreshToken(String refreshToken, UUID tenantId) {
        if (refreshToken == null) {
            return;
        }
        setTenantContext(tenantId);
        jdbcTemplate.update(
            "UPDATE refresh_tokens SET revoked_at = now(), updated_at = now() "
                + "WHERE token_hash = ?",
            sha256(refreshToken)
        );
    }

    @Transactional
    public void revokeAllSessions(UUID tenantId, UUID userId) {
        setTenantContext(tenantId);
        jdbcTemplate.update(
            "UPDATE refresh_tokens SET revoked_at = now(), updated_at = now() "
                + "WHERE tenant_id = ? AND user_id = ? AND revoked_at IS NULL",
            tenantId,
            userId
        );
        audit(tenantId, userId, "AUTH.SESSIONS.REVOKE_ALL", "user", userId, null, "{}");
    }

    @Transactional(readOnly = true)
    public List<SessionResponse> sessions(UUID tenantId, UUID userId) {
        setTenantContext(tenantId);
        return jdbcTemplate.query(
            """
            SELECT id, device_name, ip_address::text, expires_at, created_at
            FROM refresh_tokens
            WHERE tenant_id = ? AND user_id = ? AND revoked_at IS NULL
              AND expires_at > now()
            ORDER BY created_at DESC
            """,
            (resultSet, rowNum) -> new SessionResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getString("device_name"),
                resultSet.getString("ip_address"),
                resultSet.getTimestamp("expires_at").toInstant(),
                resultSet.getTimestamp("created_at").toInstant()
            ),
            tenantId,
            userId
        );
    }

    @Transactional
    public void requestPasswordReset(PasswordResetRequest request) {
        UUID tenantId = jdbcTemplate.queryForObject(
            "SELECT id FROM tenants WHERE code = ? AND deleted_at IS NULL",
            UUID.class,
            request.tenantCode()
        );
        setTenantContext(tenantId);
        UUID userId;
        try {
            userId = jdbcTemplate.queryForObject(
                "SELECT id FROM users WHERE tenant_id = ? AND lower(email) = lower(?)",
                UUID.class,
                tenantId,
                request.email()
            );
        } catch (org.springframework.dao.EmptyResultDataAccessException exception) {
            return;
        }
        createVerificationToken(tenantId, userId, "PASSWORD_RESET");
    }

    @Transactional
    public void resetPassword(PasswordReset request) {
        String hash = sha256(request.token());
        UUID tenantId = jdbcTemplate.queryForObject(
            "SELECT tenant_id FROM verification_tokens "
                + "WHERE token_hash = ? AND token_type = 'PASSWORD_RESET'",
            UUID.class,
            hash
        );
        setTenantContext(tenantId);
        UUID userId = jdbcTemplate.queryForObject(
            "SELECT user_id FROM verification_tokens "
                + "WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > now()",
            UUID.class,
            hash
        );
        jdbcTemplate.update(
            "UPDATE users SET password_hash = ?, failed_login_count = 0, "
                + "locked_until = NULL, updated_at = now() WHERE id = ?",
            passwordEncoder.encode(request.newPassword()),
            userId
        );
        jdbcTemplate.update(
            "UPDATE verification_tokens SET consumed_at = now() WHERE token_hash = ?",
            hash
        );
        audit(tenantId, userId, "AUTH.PASSWORD_RESET", "user", userId, null, "{}");
    }

    @Transactional
    public void verifyEmail(EmailVerifyRequest request) {
        String hash = sha256(request.token());
        UUID tenantId = jdbcTemplate.queryForObject(
            "SELECT tenant_id FROM verification_tokens "
                + "WHERE token_hash = ? AND token_type = 'EMAIL_VERIFY'",
            UUID.class,
            hash
        );
        setTenantContext(tenantId);
        UUID userId = jdbcTemplate.queryForObject(
            "SELECT user_id FROM verification_tokens "
                + "WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > now()",
            UUID.class,
            hash
        );
        jdbcTemplate.update(
            "UPDATE users SET email_verified_at = now(), updated_at = now() WHERE id = ?",
            userId
        );
        jdbcTemplate.update(
            "UPDATE verification_tokens SET consumed_at = now() WHERE token_hash = ?",
            hash
        );
        audit(tenantId, userId, "AUTH.EMAIL_VERIFIED", "user", userId, null, "{}");
    }

    private void createVerificationToken(UUID tenantId, UUID userId, String tokenType) {
        String token = generateOpaqueToken();
        jdbcTemplate.update(
            """
            INSERT INTO verification_tokens
                (tenant_id, user_id, token_hash, token_type, expires_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            tenantId,
            userId,
            sha256(token),
            tokenType,
            java.sql.Timestamp.from(Instant.now().plus(24, ChronoUnit.HOURS))
        );
    }

    private void setTenantContext(UUID tenantId) {
        TenantContext.set(tenantId);
        jdbcTemplate.queryForObject(
            "SELECT set_config('campusos.tenant_id', ?, true)",
            String.class,
            tenantId.toString()
        );
    }

    private void recordLoginAttempt(UUID tenantId, String email, String ipAddress, boolean succeeded) {
        jdbcTemplate.update(
            "INSERT INTO login_attempts (tenant_id, email, ip_address, succeeded) "
                + "VALUES (?, ?, cast(? as inet), ?)",
            tenantId,
            email,
            ipAddress,
            succeeded
        );
    }

    private void audit(
        UUID tenantId,
        UUID actorId,
        String action,
        String entityType,
        UUID entityId,
        String beforeData,
        String afterData
    ) {
        jdbcTemplate.update(
            """
            INSERT INTO audit_log
                (tenant_id, actor_id, action, entity_type, entity_id, before_data, after_data)
            VALUES (?, ?, ?, ?, ?, cast(? as jsonb), cast(? as jsonb))
            """,
            tenantId,
            actorId,
            action,
            entityType,
            entityId,
            beforeData,
            afterData
        );
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private record UserRow(
        UUID id,
        String email,
        String passwordHash,
        String status,
        int failedLoginCount,
        Instant lockedUntil
    ) {}

    private record RefreshRow(
        UUID id,
        UUID tenantId,
        UUID userId,
        UUID familyId,
        Instant expiresAt,
        Instant revokedAt,
        String email
    ) {}

    private record SignupReviewRow(UUID userId, String requestedRole) {}

    public record LoginResult(
        String accessToken,
        String refreshToken,
        UUID refreshId,
        LoginResponse response
    ) {}

    public record RefreshResult(String accessToken, String refreshToken) {}

    public static class AuthenticationException extends RuntimeException {
        public AuthenticationException(String message) {
            super(message);
        }
    }
}
