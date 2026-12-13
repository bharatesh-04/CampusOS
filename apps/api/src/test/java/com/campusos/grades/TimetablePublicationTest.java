package com.campusos.grades;

import com.campusos.common.TenantJdbc;
import com.campusos.identity.TenantContext;
import com.campusos.identity.UserPrincipal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class TimetablePublicationTest {
    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    @Test
    void createsManualSlotsAsPublishedImmediately() {
        UUID tenantId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID termId = UUID.randomUUID();
        UUID sectionId = UUID.randomUUID();
        UUID roomId = UUID.randomUUID();
        UUID facultyId = UUID.randomUUID();
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        AcademicRecordsController controller =
            new AcademicRecordsController(new TenantJdbc(jdbc));
        UserPrincipal principal = new UserPrincipal(
            userId,
            tenantId,
            "admin@example.edu",
            List.of(new SimpleGrantedAuthority("ROLE_USER"))
        );
        Instant startsAt = Instant.parse("2027-01-05T10:00:00Z");
        AcademicRecordsDtos.TimetableRequest request =
            new AcademicRecordsDtos.TimetableRequest(
                termId, sectionId, roomId, facultyId, startsAt, startsAt.plusSeconds(3600));

        AcademicRecordsDtos.TimetableResponse response =
            controller.createTimetableSlot(principal, request);

        assertEquals("PUBLISHED", response.status());
        ArgumentCaptor<Object[]> parameters = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).update(contains("VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PUBLISHED')"),
            parameters.capture());
        assertEquals(8, parameters.getValue().length);
    }

    @Test
    void rejectsManualSlotsWithNonPositiveDuration() {
        UUID tenantId = UUID.randomUUID();
        UserPrincipal principal = new UserPrincipal(
            UUID.randomUUID(),
            tenantId,
            "admin@example.edu",
            List.of(new SimpleGrantedAuthority("ROLE_USER"))
        );
        AcademicRecordsController controller = new AcademicRecordsController(
            new TenantJdbc(mock(JdbcTemplate.class)));
        Instant startsAt = Instant.parse("2027-01-05T10:00:00Z");
        AcademicRecordsDtos.TimetableRequest request =
            new AcademicRecordsDtos.TimetableRequest(
                UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                UUID.randomUUID(), startsAt, startsAt);

        assertThrows(ResponseStatusException.class,
            () -> controller.createTimetableSlot(principal, request));
    }
}
