package com.campusos.identity;

import java.net.URI;
import java.util.Map;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(org.springframework.dao.OptimisticLockingFailureException.class)
    public ProblemDetail optimisticConflict(
        org.springframework.dao.OptimisticLockingFailureException exception
    ) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            "The resource changed after it was read"
        );
        detail.setType(URI.create("urn:campusos:error:optimistic-lock"));
        detail.setProperty("code", "RESOURCE_VERSION_CONFLICT");
        return detail;
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    public org.springframework.http.ProblemDetail conflict(
        DataIntegrityViolationException exception
    ) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT,
            "The requested operation conflicts with existing data"
        );
        detail.setType(URI.create("urn:campusos:error:conflict"));
        detail.setProperty("code", "DATA_CONFLICT");
        return detail;
    }
    @ExceptionHandler(AuthService.AuthenticationException.class)
    public ProblemDetail authenticationFailure(AuthService.AuthenticationException exception) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.UNAUTHORIZED,
            exception.getMessage()
        );
        detail.setType(URI.create("urn:campusos:error:auth"));
        detail.setProperty("code", "AUTH_INVALID_CREDENTIALS");
        return detail;
    }

    @ExceptionHandler(EmptyResultDataAccessException.class)
    public ProblemDetail notFound(EmptyResultDataAccessException exception) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.NOT_FOUND,
            "Resource not found"
        );
        detail.setType(URI.create("urn:campusos:error:not-found"));
        detail.setProperty("code", "RESOURCE_NOT_FOUND");
        return detail;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail validation(MethodArgumentNotValidException exception) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "Request validation failed"
        );
        detail.setType(URI.create("urn:campusos:error:validation"));
        detail.setProperty("code", "VALIDATION_FAILED");
        detail.setProperty(
            "fields",
            exception.getBindingResult().getFieldErrors().stream()
                .collect(java.util.stream.Collectors.toMap(
                    fieldError -> fieldError.getField(),
                    fieldError -> fieldError.getDefaultMessage(),
                    (left, right) -> left
                ))
        );
        return detail;
    }

    @ExceptionHandler(org.springframework.web.bind.MissingRequestHeaderException.class)
    public ProblemDetail missingTenant(
        org.springframework.web.bind.MissingRequestHeaderException exception
    ) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST,
            "X-Tenant-ID is required"
        );
        detail.setType(URI.create("urn:campusos:error:tenant"));
        detail.setProperty("code", "TENANT_HEADER_REQUIRED");
        return detail;
    }
}
