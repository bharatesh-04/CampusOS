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
        jdbcTemplate.update(
            "SELECT set_config('campusos.tenant_id', ?, true)",
            tenantId.toString()
        );
    }
}
