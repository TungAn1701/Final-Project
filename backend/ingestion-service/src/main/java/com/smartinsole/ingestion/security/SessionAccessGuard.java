package com.smartinsole.ingestion.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Single ownership check for every way sensor data can enter (REST and WebSocket).
 * A CUSTOMER may only write into an existing session of their own; if ownership cannot be verified, access is denied.
 */
@Slf4j
@Component
public class SessionAccessGuard {

    private static final Pattern SESSION_ID = Pattern.compile("^[A-Za-z0-9_-]{1,36}$");
    private static final long CACHE_TTL_MS = Duration.ofSeconds(60).toMillis();
    private static final int CACHE_MAX = 10_000;

    private final RestTemplate restTemplate;
    private final Map<String, Long> verifiedUntil = new ConcurrentHashMap<>();

    @Value("${customer.service.url:http://localhost:8082}")
    private String customerServiceUrl = "http://localhost:8082";

    @Value("${internal.service.key}")
    private String internalServiceKey;

    public SessionAccessGuard(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /** Returns OK when data may be written into the session, otherwise the status to answer with. */
    public HttpStatus check(String sessionId, Authentication auth) {
        if (auth == null || !auth.isAuthenticated()) {
            return HttpStatus.UNAUTHORIZED;
        }
        if (sessionId == null || !SESSION_ID.matcher(sessionId).matches()) {
            return HttpStatus.BAD_REQUEST;
        }
        boolean isCustomer = auth.getAuthorities().stream().anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()));
        if (!isCustomer) {
            return HttpStatus.OK;
        }
        String ownCustomerId = auth.getDetails() instanceof String details ? details : null;
        if (ownCustomerId == null) {
            return HttpStatus.FORBIDDEN;
        }
        String cacheKey = ownCustomerId + "|" + sessionId;
        Long until = verifiedUntil.get(cacheKey);
        if (until != null && until > System.currentTimeMillis()) {
            return HttpStatus.OK;
        }
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.set("X-Internal-Service-Key", internalServiceKey);
            ResponseEntity<Map<String, Object>> resp = restTemplate.exchange(
                    customerServiceUrl + "/api/v1/sessions/" + sessionId,
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    new ParameterizedTypeReference<>() {}
            );
            Map<String, Object> body = resp.getBody();
            if (body == null || !ownCustomerId.equals(body.get("customerId"))) {
                log.warn("Blocked customer {} from writing into session {}", ownCustomerId, sessionId);
                return HttpStatus.FORBIDDEN;
            }
        } catch (HttpClientErrorException.NotFound notFound) {
            return HttpStatus.NOT_FOUND;
        } catch (Exception ex) {
            log.warn("Could not verify owner of session {}: {}", sessionId, ex.getMessage());
            return HttpStatus.SERVICE_UNAVAILABLE;
        }
        if (verifiedUntil.size() >= CACHE_MAX) {
            verifiedUntil.clear();
        }
        verifiedUntil.put(cacheKey, System.currentTimeMillis() + CACHE_TTL_MS);
        return HttpStatus.OK;
    }
}
