package com.campusos.notifications;

import com.campusos.common.TenantJdbc;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReliabilityJobs {
    private final TenantJdbc tenantJdbc;
    private final String encryptionKey;
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build();

    public ReliabilityJobs(
        TenantJdbc tenantJdbc,
        @Value("${campusos.webhooks.encryption-key:development-only-webhook-key-change-me}")
        String encryptionKey
    ) {
        this.tenantJdbc = tenantJdbc;
        this.encryptionKey = encryptionKey;
    }

    @Scheduled(fixedDelayString = "${campusos.jobs.outbox-delay-ms:10000}")
    @SchedulerLock(name = "outboxPublisher", lockAtLeastFor = "PT2S", lockAtMostFor = "PT9M")
    public void publishOutbox() {
        var events = tenantJdbc.jdbc().query(
            """
            SELECT id, tenant_id, event_type, aggregate_id, payload
            FROM outbox_events
            WHERE published_at IS NULL
              AND available_at <= now()
            ORDER BY available_at
            LIMIT 100
            """,
            (rs, row) -> new OutboxRow(
                rs.getObject("id", UUID.class),
                rs.getObject("tenant_id", UUID.class),
                rs.getString("event_type"),
                rs.getObject("aggregate_id", UUID.class),
                rs.getString("payload")
            )
        );
        for (OutboxRow event : events) {
            try {
                tenantJdbc.setContext(event.tenantId());
                tenantJdbc.jdbc().update(
                    """
                    INSERT INTO webhook_deliveries
                        (tenant_id, endpoint_id, event_type, payload, next_attempt_at)
                    SELECT ?, e.id, ?, cast(? as jsonb), now()
                    FROM webhook_endpoints e
                    WHERE e.tenant_id = ?
                      AND e.enabled = true
                      AND e.deleted_at IS NULL
                      AND (e.events = '[]'::jsonb
                           OR e.events @> to_jsonb(ARRAY[?]))
                    """,
                    event.tenantId(), event.eventType(),
                    event.payload(), event.tenantId(), event.eventType()
                );
                tenantJdbc.jdbc().update(
                    "UPDATE outbox_events SET published_at = now(), "
                        + "updated_at = now() WHERE tenant_id = ? AND id = ?",
                    event.tenantId(), event.id()
                );
            } catch (Exception exception) {
                tenantJdbc.jdbc().update(
                    "UPDATE outbox_events SET attempts = attempts + 1, "
                        + "available_at = now() + interval '1 minute', "
                        + "last_error = ?, updated_at = now() "
                        + "WHERE tenant_id = ? AND id = ?",
                    exception.getMessage(), event.tenantId(), event.id()
                );
            }
        }
    }

    @Scheduled(fixedDelayString = "${campusos.jobs.webhook-delay-ms:15000}")
    @SchedulerLock(name = "webhookDeliveries", lockAtLeastFor = "PT2S", lockAtMostFor = "PT9M")
    public void deliverWebhooks() {
        var deliveries = tenantJdbc.jdbc().query(
            """
            SELECT d.id, d.tenant_id, d.endpoint_id, d.event_type, d.payload,
                   e.url, e.secret_encrypted
            FROM webhook_deliveries d
            JOIN webhook_endpoints e ON e.id = d.endpoint_id
                AND e.tenant_id = d.tenant_id
            WHERE d.delivered_at IS NULL
              AND d.next_attempt_at <= now()
              AND d.attempts < 8
            ORDER BY d.next_attempt_at
            LIMIT 50
            """,
            (rs, row) -> new DeliveryRow(
                rs.getObject("id", UUID.class),
                rs.getObject("tenant_id", UUID.class),
                rs.getObject("endpoint_id", UUID.class),
                rs.getString("event_type"),
                rs.getString("payload"),
                rs.getString("url"),
                rs.getString("secret_encrypted")
            )
        );
        for (DeliveryRow delivery : deliveries) {
            try {
                tenantJdbc.setContext(delivery.tenantId());
                String secret = decrypt(delivery.secretEncrypted());
                String payload = delivery.payload();
                String timestamp = Long.toString(Instant.now().getEpochSecond());
                String signature = hmacSha256(secret, timestamp + "." + payload);
                HttpRequest request = HttpRequest.newBuilder(URI.create(delivery.url()))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .header("X-CampusOS-Event", delivery.eventType())
                    .header("X-CampusOS-Timestamp", timestamp)
                    .header("X-CampusOS-Signature", "sha256=" + signature)
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
                HttpResponse<String> response = httpClient.send(
                    request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    tenantJdbc.jdbc().update(
                        "UPDATE webhook_deliveries SET delivered_at = now(), "
                            + "attempts = attempts + 1, last_status = ?, "
                            + "updated_at = now() WHERE tenant_id = ? AND id = ?",
                        response.statusCode(), delivery.tenantId(), delivery.id());
                } else {
                    failDelivery(delivery, response.statusCode(),
                        "HTTP " + response.statusCode());
                }
            } catch (Exception exception) {
                failDelivery(delivery, null, exception.getMessage());
            }
        }
    }

    private void failDelivery(DeliveryRow delivery, Integer status, String error) {
        tenantJdbc.jdbc().update(
            """
            UPDATE webhook_deliveries
            SET attempts = attempts + 1,
                last_status = ?,
                last_error = ?,
                next_attempt_at = now() + (power(2, least(attempts, 8)) * interval '1 minute'),
                updated_at = now()
            WHERE tenant_id = ? AND id = ?
            """,
            status, error, delivery.tenantId(), delivery.id()
        );
    }

    private String decrypt(String ciphertext) {
        try {
            byte[] combined = Base64.getDecoder().decode(ciphertext);
            byte[] iv = java.util.Arrays.copyOfRange(combined, 0, 12);
            byte[] encrypted = java.util.Arrays.copyOfRange(combined, 12, combined.length);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] key = java.util.Arrays.copyOf(
                digest.digest(encryptionKey.getBytes(StandardCharsets.UTF_8)), 16);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,
                new SecretKeySpec(key, "AES"),
                new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to decrypt webhook secret", exception);
        }
    }

    private String hmacSha256(String secret, String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(
                secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(
                mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception exception) {
            throw new IllegalStateException("Unable to sign webhook", exception);
        }
    }

    private record OutboxRow(
        UUID id,
        UUID tenantId,
        String eventType,
        UUID aggregateId,
        String payload
    ) {}

    private record DeliveryRow(
        UUID id,
        UUID tenantId,
        UUID endpointId,
        String eventType,
        String payload,
        String url,
        String secretEncrypted
    ) {}
}
