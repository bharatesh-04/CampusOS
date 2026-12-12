package com.campusos.identity;

import com.campusos.identity.AuthDtos.SignupRequest;
import com.campusos.identity.AuthDtos.SignupRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class AuthServiceTest {
    @Test
    void rejectsAdminSignupBeforePersistingAccount() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        AuthService authService = new AuthService(jdbcTemplate, mock(JwtService.class));
        SignupRequest request = new SignupRequest(
            "DEMO",
            "Admin User",
            "admin@example.edu",
            "valid-password-123",
            SignupRole.ADMIN
        );

        ResponseStatusException exception = assertThrows(
            ResponseStatusException.class,
            () -> authService.signup(request)
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verifyNoInteractions(jdbcTemplate);
    }
}
