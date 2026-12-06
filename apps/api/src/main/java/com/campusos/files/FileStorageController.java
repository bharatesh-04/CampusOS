package com.campusos.files;

import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;

@RestController
@RequestMapping("/api/v1/files")
public class FileStorageController {
    private static final Set<String> ALLOWED_TYPES = Set.of(
        "application/pdf",
        "text/csv",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "image/jpeg",
        "image/png"
    );

    private final TenantJdbc tenantJdbc;
    private final String endpoint;
    private final String region;
    private final String bucket;
    private final String accessKey;
    private final String secretKey;
    private final int signedUrlMinutes;

    public FileStorageController(
        TenantJdbc tenantJdbc,
        @Value("${campusos.storage.endpoint:}") String endpoint,
        @Value("${campusos.storage.region:us-east-1}") String region,
        @Value("${campusos.storage.bucket:}") String bucket,
        @Value("${campusos.storage.access-key:}") String accessKey,
        @Value("${campusos.storage.secret-key:}") String secretKey,
        @Value("${campusos.storage.signed-url-minutes:15}") int signedUrlMinutes
    ) {
        this.tenantJdbc = tenantJdbc;
        this.endpoint = endpoint;
        this.region = region;
        this.bucket = bucket;
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.signedUrlMinutes = signedUrlMinutes;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public FileDtos.UploadResponse upload(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam("file") MultipartFile file
    ) throws IOException {
        tenantJdbc.setContext(principal.tenantId());
        if (file.isEmpty()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "File is empty");
        }
        if (file.getSize() > 25 * 1024 * 1024) {
            throw new ResponseStatusException(
                HttpStatus.CONTENT_TOO_LARGE, "File exceeds 25 MB");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_TYPES.contains(contentType)) {
            throw new ResponseStatusException(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "File type is not allowed");
        }
        UUID id = UUID.randomUUID();
        String storageKey = principal.tenantId() + "/" + id + "/"
            + sanitize(file.getOriginalFilename());
        tenantJdbc.jdbc().update(
            """
            INSERT INTO files
                (id, tenant_id, owner_id, storage_key, original_name,
                 content_type, byte_size, checksum_sha256, virus_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
            """,
            id, principal.tenantId(), principal.id(), storageKey,
            sanitize(file.getOriginalFilename()), contentType, file.getSize(),
            sha256(file.getBytes()));
        if (!bucket.isBlank() && !accessKey.isBlank() && !secretKey.isBlank()) {
            software.amazon.awssdk.services.s3.S3ClientBuilder clientBuilder =
                S3Client.builder()
                    .region(Region.of(region))
                    .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey, secretKey)))
                    .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(!endpoint.isBlank())
                        .build());
            if (!endpoint.isBlank()) {
                clientBuilder.endpointOverride(URI.create(endpoint));
            }
            try (S3Client client = clientBuilder.build()) {
                client.putObject(
                    PutObjectRequest.builder()
                        .bucket(bucket)
                        .key(storageKey)
                        .contentType(contentType)
                        .build(),
                    software.amazon.awssdk.core.sync.RequestBody.fromBytes(
                        file.getBytes()));
            }
        }
        tenantJdbc.jdbc().update(
            """
            INSERT INTO outbox_events
                (tenant_id, aggregate_type, aggregate_id, event_type, payload)
            VALUES (?, 'file', ?, 'file.uploaded', cast(? as jsonb))
            """,
            principal.tenantId(), id,
            "{\"fileId\":\"" + id + "\",\"virusScanRequired\":true}");
        return new FileDtos.UploadResponse(
            id, sanitize(file.getOriginalFilename()), contentType,
            file.getSize(), "PENDING", Instant.now());
    }

    @GetMapping("/{id}/download")
    @Transactional(readOnly = true)
    public FileDtos.DownloadResponse download(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        tenantJdbc.setContext(principal.tenantId());
        String storageKey = tenantJdbc.jdbc().queryForObject(
            """
            SELECT storage_key FROM files
            WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL
            """,
            String.class, principal.tenantId(), id);
        if (bucket.isBlank() || accessKey.isBlank() || secretKey.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "S3-compatible file storage is not configured");
        }
        Instant expiresAt = Instant.now().plusSeconds(signedUrlMinutes * 60L);
        S3Presigner.Builder presignerBuilder = S3Presigner.builder()
            .region(Region.of(region))
            .credentialsProvider(StaticCredentialsProvider.create(
                AwsBasicCredentials.create(accessKey, secretKey)))
            .serviceConfiguration(S3Configuration.builder()
                .pathStyleAccessEnabled(!endpoint.isBlank())
                .build());
        if (!endpoint.isBlank()) {
            presignerBuilder.endpointOverride(URI.create(endpoint));
        }
        try (S3Presigner presigner = presignerBuilder.build()) {
            GetObjectRequest objectRequest = GetObjectRequest.builder()
                .bucket(bucket)
                .key(storageKey)
                .build();
            GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(signedUrlMinutes))
                .getObjectRequest(objectRequest)
                .build();
            String url = presigner.presignGetObject(presignRequest).url().toString();
            return new FileDtos.DownloadResponse(id, url, expiresAt);
        }
    }

    private String sanitize(String name) {
        if (name == null || name.isBlank()) {
            return "upload";
        }
        return name.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private String sha256(byte[] value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }
}
