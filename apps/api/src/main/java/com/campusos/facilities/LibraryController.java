package com.campusos.facilities;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/library")
public class LibraryController {
    private final TenantJdbc tenantJdbc;

    public LibraryController(TenantJdbc tenantJdbc) {
        this.tenantJdbc = tenantJdbc;
    }

    @GetMapping("/books")
    @Transactional(readOnly = true)
    public PageResponse<LibraryDtos.BookResponse> books(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "") String search
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        String pattern = "%" + search.trim().toLowerCase() + "%";
        List<LibraryDtos.BookResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, accession_number, title, author, isbn, category,
                   shelf_location, total_copies, available_copies, status
            FROM library_books
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(title) LIKE ? OR lower(author) LIKE ?
                   OR lower(accession_number) LIKE ?)
            ORDER BY title LIMIT ? OFFSET ?
            """,
            (rs, row) -> new LibraryDtos.BookResponse(
                rs.getObject("id", UUID.class),
                rs.getString("accession_number"),
                rs.getString("title"),
                rs.getString("author"),
                rs.getString("isbn"),
                rs.getString("category"),
                rs.getString("shelf_location"),
                rs.getInt("total_copies"),
                rs.getInt("available_copies"),
                rs.getString("status")),
            principal.tenantId(), search.trim(), pattern, pattern, pattern,
            boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            """
            SELECT count(*) FROM library_books
            WHERE tenant_id = ? AND deleted_at IS NULL
              AND (? = '' OR lower(title) LIKE ? OR lower(author) LIKE ?
                   OR lower(accession_number) LIKE ?)
            """,
            Long.class, principal.tenantId(), search.trim(),
            pattern, pattern, pattern);
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @PostMapping("/books")
    @Transactional
    public LibraryDtos.BookResponse createBook(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody LibraryDtos.BookRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO library_books
                (id, tenant_id, accession_number, title, author, isbn, category,
                 shelf_location, total_copies, available_copies, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            id, principal.tenantId(), request.accessionNumber(), request.title(),
            request.author(), request.isbn(), request.category(),
            request.shelfLocation(), request.totalCopies(), request.availableCopies(),
            request.status() == null ? "AVAILABLE" : request.status());
        return toResponse(id, request);
    }

    @PutMapping("/books/{id}")
    @Transactional
    public LibraryDtos.BookResponse updateBook(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody LibraryDtos.BookRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            """
            UPDATE library_books SET accession_number = ?, title = ?, author = ?,
                isbn = ?, category = ?, shelf_location = ?, total_copies = ?,
                available_copies = ?, status = ?, updated_at = now(), version = version + 1
            WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL
            """,
            request.accessionNumber(), request.title(), request.author(),
            request.isbn(), request.category(), request.shelfLocation(),
            request.totalCopies(), request.availableCopies(),
            request.status() == null ? "AVAILABLE" : request.status(),
            id, principal.tenantId());
        return toResponse(id, request);
    }

    @DeleteMapping("/books/{id}")
    @Transactional
    public ResponseEntity<Void> deleteBook(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        tenantJdbc.jdbc().update(
            "UPDATE library_books SET deleted_at = now(), updated_at = now() "
                + "WHERE id = ? AND tenant_id = ?",
            id, principal.tenantId());
        return ResponseEntity.noContent().build();
    }

    private LibraryDtos.BookResponse toResponse(UUID id, LibraryDtos.BookRequest request) {
        return new LibraryDtos.BookResponse(
            id, request.accessionNumber(), request.title(), request.author(),
            request.isbn(), request.category(), request.shelfLocation(),
            request.totalCopies(), request.availableCopies(),
            request.status() == null ? "AVAILABLE" : request.status());
    }
}
