package com.campusos.database;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest
class TenantIsolationTest {
    @Container
    static final PostgreSQLContainer<?> postgres =
        new PostgreSQLContainer<>("postgres:16.6-alpine");

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.flyway.url", postgres::getJdbcUrl);
        registry.add("spring.flyway.user", postgres::getUsername);
        registry.add("spring.flyway.password", postgres::getPassword);
    }

    @Autowired
    private DataSource dataSource;

    @Test
    void rejectsCrossTenantDepartmentReads() throws Exception {
        UUID tenantA = UUID.fromString("10000000-0000-7000-8000-000000000001");
        UUID tenantB = UUID.fromString("20000000-0000-7000-8000-000000000002");

        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute("SET campusos.tenant_id = ''");
            statement.execute("INSERT INTO tenants (id, code, name) VALUES ('"
                + tenantA + "', 'A', 'Tenant A')");
            statement.execute("INSERT INTO tenants (id, code, name) VALUES ('"
                + tenantB + "', 'B', 'Tenant B')");

            statement.execute("SELECT set_config('campusos.tenant_id', '" + tenantA + "', false)");
            statement.execute(
                "INSERT INTO departments (tenant_id, code, name) "
                    + "VALUES ('" + tenantA + "', 'A-DPT', 'Department A')"
            );
            statement.execute("SELECT set_config('campusos.tenant_id', '" + tenantB + "', false)");
            statement.execute(
                "INSERT INTO departments (tenant_id, code, name) "
                    + "VALUES ('" + tenantB + "', 'B-DPT', 'Department B')"
            );

            int tenantBVisibleFromTenantA = 0;
            statement.execute("SELECT set_config('campusos.tenant_id', '" + tenantA + "', false)");
            try (var result = statement.executeQuery(
                "SELECT count(*) FROM departments WHERE code = 'B-DPT'")) {
                if (result.next()) {
                    tenantBVisibleFromTenantA = result.getInt(1);
                }
            }
            assertEquals(0, tenantBVisibleFromTenantA);
        }
    }

    @Test
    void databaseExcludesOverlappingConfirmedBookings() throws Exception {
        UUID tenantId = UUID.fromString("30000000-0000-7000-8000-000000000003");

        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute("INSERT INTO tenants (id, code, name) VALUES ('"
                + tenantId + "', 'C', 'Tenant C')");
            statement.execute("SELECT set_config('campusos.tenant_id', '" + tenantId + "', false)");
            statement.execute(
                "INSERT INTO users (id, tenant_id, email, display_name) "
                    + "VALUES ('40000000-0000-7000-8000-000000000004', '" + tenantId
                    + "', 'owner@example.test', 'Owner')"
            );
            statement.execute(
                "INSERT INTO buildings (id, tenant_id, code, name) "
                    + "VALUES ('50000000-0000-7000-8000-000000000005', '" + tenantId
                    + "', 'B1', 'Building')"
            );
            statement.execute(
                "INSERT INTO rooms (id, tenant_id, building_id, code, name, room_type, capacity) "
                    + "VALUES ('60000000-0000-7000-8000-000000000006', '" + tenantId
                    + "', '50000000-0000-7000-8000-000000000005', 'R1', 'Room', "
                    + "'CLASSROOM', 30)"
            );

            String insertBooking =
                "INSERT INTO bookings "
                    + "(tenant_id, room_id, requester_id, title, starts_at, ends_at, status) "
                    + "VALUES ('" + tenantId
                    + "', '60000000-0000-7000-8000-000000000006', "
                    + "'40000000-0000-7000-8000-000000000004', 'First', "
                    + "'2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z', 'CONFIRMED')";
            statement.execute(insertBooking);

            String overlappingBooking =
                "INSERT INTO bookings "
                    + "(tenant_id, room_id, requester_id, title, starts_at, ends_at, status) "
                    + "VALUES ('" + tenantId
                    + "', '60000000-0000-7000-8000-000000000006', "
                    + "'40000000-0000-7000-8000-000000000004', 'Overlap', "
                    + "'2026-12-01T10:30:00Z', '2026-12-01T11:30:00Z', 'CONFIRMED')";
            assertThrows(SQLException.class, () -> statement.execute(overlappingBooking));
        }
    }
}
