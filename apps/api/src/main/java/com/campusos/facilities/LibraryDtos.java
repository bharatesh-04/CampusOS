package com.campusos.facilities;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

public final class LibraryDtos {
    private LibraryDtos() {}

    public record BookRequest(
        @NotBlank String accessionNumber,
        @NotBlank String title,
        @NotBlank String author,
        String isbn,
        String category,
        String shelfLocation,
        @Min(0) int totalCopies,
        @Min(0) int availableCopies,
        String status
    ) {}

    public record BookResponse(
        UUID id,
        String accessionNumber,
        String title,
        String author,
        String isbn,
        String category,
        String shelfLocation,
        int totalCopies,
        int availableCopies,
        String status
    ) {}
}
