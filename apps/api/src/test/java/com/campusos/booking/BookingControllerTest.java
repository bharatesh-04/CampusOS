package com.campusos.booking;

import com.campusos.common.TenantJdbc;
import com.campusos.identity.TenantContext;
import com.campusos.identity.UserPrincipal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

class BookingControllerTest {
    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    @Test
    void createsRoomBookingsAsConfirmedWithoutApprovalRules() {
        UUID tenantId = UUID.randomUUID();
        UUID requesterId = UUID.randomUUID();
        UUID roomId = UUID.randomUUID();
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(
            contains("SELECT EXISTS"), eq(Boolean.class), eq(tenantId), eq(roomId)
        )).thenReturn(true);
        BookingController controller = new BookingController(new TenantJdbc(jdbc));
        UserPrincipal principal = new UserPrincipal(
            requesterId,
            tenantId,
            "student@example.edu",
            List.of(new SimpleGrantedAuthority("ROLE_USER"))
        );
        Instant startsAt = Instant.parse("2027-01-05T10:00:00Z");
        BookingDtos.BookingRequest request = new BookingDtos.BookingRequest(
            roomId,
            "Study group",
            "Project meeting",
            startsAt,
            startsAt.plusSeconds(3600),
            null,
            null
        );

        ResponseEntity<BookingDtos.BookingResponse> response =
            controller.createBooking(principal, null, request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertEquals("CONFIRMED", response.getBody().status());
        ArgumentCaptor<Object[]> parameters = ArgumentCaptor.forClass(Object[].class);
        verify(jdbc).update(contains("INSERT INTO bookings"), parameters.capture());
        assertEquals("CONFIRMED", parameters.getValue()[8]);
    }
}
