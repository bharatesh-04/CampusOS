package com.campusos.identity;

import com.campusos.identity.AuthDtos.EmailVerifyRequest;
import com.campusos.identity.AuthDtos.LoginRequest;
import com.campusos.identity.AuthDtos.LoginResponse;
import com.campusos.identity.AuthDtos.PasswordReset;
import com.campusos.identity.AuthDtos.PasswordResetRequest;
import com.campusos.identity.AuthDtos.RefreshResponse;
import com.campusos.identity.AuthDtos.SessionResponse;
import com.campusos.identity.AuthDtos.SignupRequest;
import com.campusos.identity.AuthDtos.SignupRequestResponse;
import com.campusos.identity.AuthDtos.SignupResponse;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthService authService;
    private final JwtService jwtService;
    private final boolean cookieSecure;

    public AuthController(
        AuthService authService,
        JwtService jwtService,
        @Value("${campusos.security.cookie-secure:false}") boolean cookieSecure
    ) {
        this.authService = authService;
        this.jwtService = jwtService;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/signup")
    public ResponseEntity<SignupResponse> signup(@Valid @RequestBody SignupRequest request) {
        boolean requiresApproval = authService.signup(request);
        return ResponseEntity.status(HttpStatus.ACCEPTED)
            .body(new SignupResponse(
                requiresApproval
                    ? "Signup submitted. An administrator must approve your account before you can sign in."
                    : "Your account is active. You can sign in now; a campus administrator manages your role permissions."
            ));
    }

    @GetMapping("/signup-requests")
    public List<SignupRequestResponse> signupRequests(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        requireUserManagement(principal);
        return authService.pendingSignupRequests(principal.tenantId());
    }

    @PostMapping("/signup-requests/{requestId}/approve")
    public ResponseEntity<Map<String, Boolean>> approveSignup(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID requestId
    ) {
        requireUserManagement(principal);
        authService.approveSignup(principal.tenantId(), principal.id(), requestId);
        return ResponseEntity.ok(Map.of("approved", true));
    }

    @PostMapping("/signup-requests/{requestId}/reject")
    public ResponseEntity<Map<String, Boolean>> rejectSignup(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID requestId
    ) {
        requireUserManagement(principal);
        authService.rejectSignup(principal.tenantId(), principal.id(), requestId);
        return ResponseEntity.ok(Map.of("rejected", true));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
        @Valid @RequestBody LoginRequest request,
        HttpServletRequest httpRequest
    ) {
        AuthService.LoginResult result = authService.login(
            request,
            truncate(httpRequest.getHeader("X-Device-Name"), 200),
            httpRequest.getRemoteAddr(),
            httpRequest.getHeader("User-Agent")
        );
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE,
                accessCookie(result.accessToken()).toString(),
                refreshCookie(result.refreshToken()).toString())
            .body(result.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<RefreshResponse> refresh(
        HttpServletRequest request,
        @RequestHeader("X-Tenant-ID") UUID tenantId
    ) {
        String refreshToken = resolveCookie(request, "campusos_refresh");
        AuthService.RefreshResult result = authService.refresh(refreshToken, tenantId);
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE,
                accessCookie(result.accessToken()).toString(),
                refreshCookie(result.refreshToken()).toString())
            .body(new RefreshResponse(result.accessToken()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Boolean>> logout(
        HttpServletRequest request,
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        String refreshToken = resolveCookie(request, "campusos_refresh");
        authService.revokeRefreshToken(refreshToken, principal.tenantId());
        return ResponseEntity.ok()
            .header(HttpHeaders.SET_COOKIE,
                expiredCookie("campusos_access").toString(),
                expiredCookie("campusos_refresh").toString())
            .body(Map.of("loggedOut", true));
    }

    @PostMapping("/sessions/revoke-all")
    public ResponseEntity<Map<String, Boolean>> revokeAllSessions(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        authService.revokeAllSessions(principal.tenantId(), principal.id());
        return ResponseEntity.ok(Map.of("revoked", true));
    }

    @GetMapping("/sessions")
    public List<SessionResponse> sessions(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return authService.sessions(principal.tenantId(), principal.id());
    }

    @GetMapping("/me")
    public Map<String, Object> me(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        return Map.of(
            "id", principal.id(),
            "tenantId", principal.tenantId(),
            "email", principal.getUsername(),
            "authorities", principal.getAuthorities()
                .stream()
                .map(Object::toString)
                .toList()
        );
    }

    @PostMapping("/password/reset/request")
    public ResponseEntity<Map<String, Boolean>> passwordResetRequest(
        @Valid @RequestBody PasswordResetRequest request
    ) {
        authService.requestPasswordReset(request);
        return ResponseEntity.ok(Map.of("accepted", true));
    }

    @PostMapping("/password/reset")
    public ResponseEntity<Map<String, Boolean>> passwordReset(
        @Valid @RequestBody PasswordReset request
    ) {
        authService.resetPassword(request);
        return ResponseEntity.ok(Map.of("reset", true));
    }

    @PostMapping("/email/verify")
    public ResponseEntity<Map<String, Boolean>> verifyEmail(
        @Valid @RequestBody EmailVerifyRequest request
    ) {
        authService.verifyEmail(request);
        return ResponseEntity.ok(Map.of("verified", true));
    }

    private ResponseCookie accessCookie(String token) {
        return ResponseCookie.from("campusos_access", token)
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path("/")
            .maxAge(java.time.Duration.ofMinutes(15))
            .build();
    }

    private ResponseCookie refreshCookie(String token) {
        return ResponseCookie.from("campusos_refresh", token)
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path("/api/v1/auth")
            .maxAge(java.time.Duration.ofDays(30))
            .build();
    }

    private ResponseCookie expiredCookie(String name) {
        return ResponseCookie.from(name, "")
            .httpOnly(true)
            .secure(cookieSecure)
            .sameSite("Lax")
            .path(name.equals("campusos_refresh") ? "/api/v1/auth" : "/")
            .maxAge(java.time.Duration.ZERO)
            .build();
    }

    private String resolveCookie(HttpServletRequest request, String name) {
        if (request.getCookies() == null) {
            return null;
        }
        return Arrays.stream(request.getCookies())
            .filter(cookie -> name.equals(cookie.getName()))
            .map(Cookie::getValue)
            .findFirst()
            .orElse(null);
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private void requireUserManagement(UserPrincipal principal) {
        boolean canManageUsers = principal.getAuthorities().stream()
            .anyMatch(authority -> "IDENTITY.USERS.MANAGE".equals(authority.getAuthority()));
        if (!canManageUsers) {
            throw new AccessDeniedException("User-management permission required");
        }
    }
}
