package com.campusos.identity;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final DataSource dataSource;

    public JwtAuthenticationFilter(JwtService jwtService, DataSource dataSource) {
        this.jwtService = jwtService;
        this.dataSource = dataSource;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        try {
            String accessToken = resolveAccessToken(request);
            if (accessToken != null) {
                Claims claims = jwtService.parse(accessToken);
                UUID userId = UUID.fromString(claims.getSubject());
                UUID tenantId = UUID.fromString(claims.get("tenant_id", String.class));
                String headerTenant = request.getHeader("X-Tenant-ID");
                if (headerTenant != null
                    && !tenantId.equals(UUID.fromString(headerTenant))) {
                    response.sendError(HttpServletResponse.SC_FORBIDDEN, "Tenant mismatch");
                    return;
                }
                TenantContext.set(tenantId);
                java.util.ArrayList<SimpleGrantedAuthority> authorities = new java.util.ArrayList<>();
                try (java.sql.Connection connection = dataSource.getConnection();
                     java.sql.PreparedStatement context = connection.prepareStatement(
                         "SELECT set_config('campusos.tenant_id', ?, true)"
                     )) {
                    connection.setAutoCommit(false);
                    context.setString(1, tenantId.toString());
                    context.execute();
                    try (java.sql.PreparedStatement statement = connection.prepareStatement(
                        """
                        SELECT DISTINCT rp.permission_code
                        FROM role_assignments ra
                        JOIN role_permissions rp ON rp.role_id = ra.role_id
                            AND rp.tenant_id = ra.tenant_id
                        WHERE ra.tenant_id = ? AND ra.user_id = ?
                          AND ra.deleted_at IS NULL
                          AND (ra.expires_at IS NULL OR ra.expires_at > now())
                        """)) {
                        statement.setObject(1, tenantId);
                        statement.setObject(2, userId);
                        try (java.sql.ResultSet resultSet = statement.executeQuery()) {
                            while (resultSet.next()) {
                                authorities.add(new SimpleGrantedAuthority(
                                    resultSet.getString("permission_code")
                                ));
                            }
                        }
                        connection.rollback();
                    }
                } catch (SQLException exception) {
                    throw new ServletException("Unable to load user permissions", exception);
                }
                if (authorities.isEmpty()) {
                    authorities.add(new SimpleGrantedAuthority("ROLE_AUTHENTICATED"));
                }
                UserPrincipal principal = new UserPrincipal(
                    userId,
                    tenantId,
                    claims.get("email", String.class),
                    authorities
                );
                UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        principal.getAuthorities()
                    );
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } else {
                String headerTenant = request.getHeader("X-Tenant-ID");
                if (headerTenant != null) {
                    TenantContext.set(UUID.fromString(headerTenant));
                }
            }
        } catch (JwtException | IllegalArgumentException exception) {
            SecurityContextHolder.clearContext();
            TenantContext.clear();
        }

        try {
            filterChain.doFilter(request, response);
        } finally {
            TenantContext.clear();
        }
    }

    private String resolveAccessToken(HttpServletRequest request) {
        String authorization = request.getHeader("Authorization");
        if (authorization != null && authorization.startsWith("Bearer ")) {
            return authorization.substring(7);
        }
        if (request.getCookies() == null) {
            return null;
        }
        return Arrays.stream(request.getCookies())
            .filter(cookie -> "campusos_access".equals(cookie.getName()))
            .map(Cookie::getValue)
            .findFirst()
            .orElse(null);
    }
}
