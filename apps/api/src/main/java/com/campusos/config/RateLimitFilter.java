package com.campusos.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(2)
public class RateLimitFilter extends OncePerRequestFilter {
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> authenticatedBuckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        String authenticatedPrincipal = request.getUserPrincipal() == null
            ? null : request.getUserPrincipal().getName();
        String identity = authenticatedPrincipal != null
            ? "user:" + authenticatedPrincipal
            : "ip:" + resolveIp(request);
        Map<String, Bucket> pool = authenticatedPrincipal == null
            ? buckets : authenticatedBuckets;
        Bucket bucket = pool.computeIfAbsent(identity,
            key -> Bucket.builder()
                .addLimit(Bandwidth.classic(
                    authenticatedPrincipal == null ? 60 : 300,
                    Refill.greedy(
                        authenticatedPrincipal == null ? 60 : 300,
                        Duration.ofMinutes(1))))
                .build());

        if (!bucket.tryConsume(1)) {
            response.setStatus(429);
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.setHeader("Retry-After", "60");
            response.getWriter().write(
                "{\"type\":\"urn:campusos:error:rate-limit\","
                    + "\"title\":\"Too Many Requests\","
                    + "\"status\":429,"
                    + "\"code\":\"RATE_LIMITED\"}");
            return;
        }
        filterChain.doFilter(request, response);
    }

    private String resolveIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
