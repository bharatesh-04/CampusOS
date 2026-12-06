package com.campusos.identity;

import java.util.UUID;
import java.util.Optional;

public final class TenantContext {
    private static final ThreadLocal<UUID> CURRENT = new ThreadLocal<>();

    private TenantContext() {}

    public static void set(UUID tenantId) {
        CURRENT.set(tenantId);
    }

    public static Optional<UUID> get() {
        return Optional.ofNullable(CURRENT.get());
    }

    public static UUID require() {
        return get().orElseThrow(() ->
            new IllegalStateException("A tenant context is required"));
    }

    public static void clear() {
        CURRENT.remove();
    }
}
