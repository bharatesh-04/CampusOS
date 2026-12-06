package com.campusos.files;

import java.time.Instant;
import java.util.UUID;

public final class FileDtos {
    private FileDtos() {}

    public record UploadResponse(
        UUID id,
        String originalName,
        String contentType,
        long byteSize,
        String virusStatus,
        Instant createdAt
    ) {}

    public record DownloadResponse(UUID id, String downloadUrl, Instant expiresAt) {}
}
