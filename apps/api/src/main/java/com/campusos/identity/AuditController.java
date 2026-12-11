package com.campusos.identity;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {
    private final JdbcTemplate jdbcTemplate;

    public AuditController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AuditResponse> search(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "50") int limit
    ) {
        TenantContext.set(principal.tenantId());
        jdbcTemplate.queryForObject(
            "SELECT set_config('campusos.tenant_id', ?, true)",
            String.class,
            principal.tenantId().toString()
        );
        int boundedLimit = Math.min(Math.max(limit, 1), 200);
        return jdbcTemplate.query(
            """
            SELECT id, actor_id, action, entity_type, entity_id,
                   before_data, after_data, correlation_id, occurred_at
            FROM audit_log
            WHERE tenant_id = ?
            ORDER BY occurred_at DESC
            LIMIT ?
            """,
            (resultSet, rowNum) -> new AuditResponse(
                resultSet.getObject("id", UUID.class),
                resultSet.getObject("actor_id", UUID.class),
                resultSet.getString("action"),
                resultSet.getString("entity_type"),
                resultSet.getObject("entity_id", UUID.class),
                resultSet.getString("before_data"),
                resultSet.getString("after_data"),
                resultSet.getString("correlation_id"),
                resultSet.getTimestamp("occurred_at").toInstant()
            ),
            principal.tenantId(),
            boundedLimit
        );
    }

    public record AuditResponse(
        UUID id,
        UUID actorId,
        String action,
        String entityType,
        UUID entityId,
        String beforeData,
        String afterData,
        String correlationId,
        Instant occurredAt
    ) {}
}
