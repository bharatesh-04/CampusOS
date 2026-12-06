package com.campusos.reporting;

import com.campusos.common.PageResponse;
import com.campusos.common.TenantJdbc;
import com.campusos.identity.UserPrincipal;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Value;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.security.SecureRandom;
import java.util.Base64;

@RestController
@RequestMapping("/api/v1")
public class ReportingController {
    private final TenantJdbc tenantJdbc;
    private final ObjectMapper objectMapper;
    private final String encryptionKey;

    public ReportingController(
        TenantJdbc tenantJdbc,
        ObjectMapper objectMapper,
        @Value("${campusos.webhooks.encryption-key:development-only-webhook-key-change-me}")
        String encryptionKey
    ) {
        this.tenantJdbc = tenantJdbc;
        this.objectMapper = objectMapper;
        this.encryptionKey = encryptionKey;
    }

    @PostMapping("/reports")
    @Transactional
    public ReportingDtos.ReportResponse createReport(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody ReportingDtos.ReportRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO report_jobs
                (id, tenant_id, requester_id, report_type, format, parameters)
            VALUES (?, ?, ?, ?, ?, cast(? as jsonb))
            """,
            id, principal.tenantId(), principal.id(), request.reportType(),
            request.format() == null ? "CSV" : request.format(),
            json(request.parameters()));
        return new ReportingDtos.ReportResponse(
            id, request.reportType(),
            request.format() == null ? "CSV" : request.format(),
            "QUEUED", null, java.time.Instant.now(), null);
    }

    @GetMapping("/reports")
    @Transactional(readOnly = true)
    public PageResponse<ReportingDtos.ReportResponse> reports(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * boundedSize;
        List<ReportingDtos.ReportResponse> items = tenantJdbc.jdbc().query(
            """
            SELECT id, report_type, format, status, file_id, created_at, finished_at
            FROM report_jobs
            WHERE tenant_id = ? AND requester_id = ? AND deleted_at IS NULL
            ORDER BY created_at DESC LIMIT ? OFFSET ?
            """,
            (rs, row) -> new ReportingDtos.ReportResponse(
                rs.getObject("id", UUID.class),
                rs.getString("report_type"),
                rs.getString("format"),
                rs.getString("status"),
                rs.getObject("file_id", UUID.class),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("finished_at") == null
                    ? null : rs.getTimestamp("finished_at").toInstant()),
            principal.tenantId(), principal.id(), boundedSize, offset);
        Long total = tenantJdbc.jdbc().queryForObject(
            "SELECT count(*) FROM report_jobs "
                + "WHERE tenant_id = ? AND requester_id = ? AND deleted_at IS NULL",
            Long.class, principal.tenantId(), principal.id());
        return new PageResponse<>(items, page, boundedSize, total,
            (int) ((total + boundedSize - 1) / boundedSize));
    }

    @GetMapping("/search")
    @Transactional(readOnly = true)
    public List<ReportingDtos.SearchResult> search(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam String q,
        @RequestParam(defaultValue = "20") int size
    ) {
        tenantJdbc.setContext(principal.tenantId());
        int boundedSize = Math.min(Math.max(size, 1), 50);
        String pattern = "%" + q.trim().toLowerCase() + "%";
        return tenantJdbc.jdbc().query(
            """
            SELECT entity_id, entity_type, title, subtitle
            FROM global_search_documents
            WHERE tenant_id = ?
              AND (
                search_vector @@ websearch_to_tsquery('simple', ?)
                OR lower(title) LIKE ? OR title %% ?
              )
            ORDER BY greatest(
                similarity(coalesce(title, ''), ?),
                ts_rank(search_vector, websearch_to_tsquery('simple', ?))
            ) DESC
            LIMIT ?
            """,
            (rs, row) -> new ReportingDtos.SearchResult(
                rs.getObject("entity_id", UUID.class),
                rs.getString("entity_type"),
                rs.getString("title"),
                rs.getString("subtitle")),
            principal.tenantId(), q.trim(), pattern, q.trim(),
            q.trim(), q.trim(), boundedSize);
    }

    @PostMapping("/webhooks")
    @Transactional
    public ReportingDtos.WebhookResponse createWebhook(
        @AuthenticationPrincipal UserPrincipal principal,
        @Valid @RequestBody ReportingDtos.WebhookRequest request
    ) {
        tenantJdbc.setContext(principal.tenantId());
        UUID id = UUID.randomUUID();
        tenantJdbc.jdbc().update(
            """
            INSERT INTO webhook_endpoints
                (id, tenant_id, name, url, secret_hash, secret_encrypted, events)
            VALUES (?, ?, ?, ?, ?, ?, cast(? as jsonb))
            """,
            id, principal.tenantId(), request.name(), request.url(),
            sha256(request.secret()), encrypt(request.secret()), json(request.events()));
        return new ReportingDtos.WebhookResponse(
            id, request.name(), request.url(), true, request.events());
    }

    @GetMapping("/webhooks")
    @Transactional(readOnly = true)
    public List<ReportingDtos.WebhookResponse> webhooks(
        @AuthenticationPrincipal UserPrincipal principal
    ) {
        tenantJdbc.setContext(principal.tenantId());
        return tenantJdbc.jdbc().query(
            """
            SELECT id, name, url, enabled, events
            FROM webhook_endpoints
            WHERE tenant_id = ? AND deleted_at IS NULL
            ORDER BY name
            """,
            (rs, row) -> {
                try {
                    java.util.List<String> events =
                        objectMapper.readValue(rs.getString("events"),
                            objectMapper.getTypeFactory()
                                .constructCollectionType(java.util.List.class, String.class));
                    return new ReportingDtos.WebhookResponse(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("url"),
                        rs.getBoolean("enabled"),
                        events);
                } catch (JsonProcessingException exception) {
                    throw new IllegalStateException(
                        "Invalid stored webhook events", exception);
                }
            },
            principal.tenantId());
    }

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(
                value == null ? java.util.Map.of() : value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Unable to serialize JSON", exception);
        }
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(
                digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    private String encrypt(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] key = java.util.Arrays.copyOf(
                digest.digest(encryptionKey.getBytes(StandardCharsets.UTF_8)), 16);
            byte[] iv = new byte[12];
            new SecureRandom().nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,
                new SecretKeySpec(key, "AES"),
                new GCMParameterSpec(128, iv));
            byte[] ciphertext = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + ciphertext.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(ciphertext, 0, combined, iv.length, ciphertext.length);
            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to encrypt webhook secret", exception);
        }
    }
}
