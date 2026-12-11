package com.campusos.common;

import com.campusos.identity.TenantContext;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class TenantJdbc {
    private final JdbcTemplate jdbcTemplate;

    public TenantJdbc(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public JdbcTemplate jdbc() {
        return jdbcTemplate;
    }

    public void setContext(UUID tenantId) {
        TenantContext.set(tenantId);
        jdbcTemplate.queryForObject(
            "SELECT set_config('campusos.tenant_id', ?, true)",
            String.class,
            tenantId.toString()
        );
    }
}
