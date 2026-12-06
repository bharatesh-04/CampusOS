package com.campusos.identity;

import java.util.Map;

public interface SsoIdentityProvider {
    String providerName();

    String authorizationUrl(String tenantCode, String state);

    ExternalIdentity exchangeCode(String tenantCode, String code);

    record ExternalIdentity(
        String subject,
        String email,
        String displayName,
        Map<String, Object> claims
    ) {}
}
