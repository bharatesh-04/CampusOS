package com.campusos.identity;

import jakarta.validation.constraints.NotBlank;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class RbacController {
    private final JdbcTemplate jdbcTemplate;

    public RbacController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/roles")
    @Transactional(readOnly = true)
    public List<RoleResponse> roles(@AuthenticationPrincipal UserPrincipal principal) {
        setTenantContext(principal.tenantId());
        return jdbcTemplate.query(
            "SELECT id, code, name, description, system_role "
                + "FROM roles WHERE tenant_id = ? AND deleted_at IS NULL "
                + "ORDER BY name",
            (resultSet, rowNum) -> roleResponse(resultSet),
            principal.tenantId()
        );
    }

    @PostMapping("/roles")
    @Transactional
    public RoleResponse createRole(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestBody CreateRoleRequest request
    ) {
        setTenantContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
            "INSERT INTO roles (id, tenant_id, code, name, description) VALUES (?, ?, ?, ?, ?)",
            id,
            principal.tenantId(),
            request.code(),
            request.name(),
            request.description()
        );
        return jdbcTemplate.queryForObject(
            "SELECT id, code, name, description, system_role FROM roles WHERE id = ?",
            (resultSet, rowNum) -> roleResponse(resultSet),
            id
        );
    }

    @PostMapping("/roles/{roleId}/permissions")
    @Transactional
    public void assignPermission(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID roleId,
        @RequestBody PermissionAssignmentRequest request
    ) {
        setTenantContext(principal.tenantId());
        jdbcTemplate.update(
            "INSERT INTO role_permissions (tenant_id, role_id, permission_code) "
                + "VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
            principal.tenantId(),
            roleId,
            request.permissionCode()
        );
    }

    @PostMapping("/users/{userId}/roles/{roleId}")
    @Transactional
    public void assignRole(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID userId,
        @PathVariable UUID roleId
    ) {
        setTenantContext(principal.tenantId());
        jdbcTemplate.update(
            "INSERT INTO role_assignments "
                + "(tenant_id, user_id, role_id, assigned_by) "
                + "VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
            principal.tenantId(),
            userId,
            roleId,
            principal.id()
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

    private RoleResponse roleResponse(ResultSet resultSet) throws SQLException {
        return new RoleResponse(
            resultSet.getObject("id", UUID.class),
            resultSet.getString("code"),
            resultSet.getString("name"),
            resultSet.getString("description"),
            resultSet.getBoolean("system_role")
        );
    }

    public record CreateRoleRequest(
        @NotBlank String code,
        @NotBlank String name,
        String description
    ) {}

    public record PermissionAssignmentRequest(@NotBlank String permissionCode) {}

    public record RoleResponse(
        UUID id,
        String code,
        String name,
        String description,
        boolean systemRole
    ) {}
}
