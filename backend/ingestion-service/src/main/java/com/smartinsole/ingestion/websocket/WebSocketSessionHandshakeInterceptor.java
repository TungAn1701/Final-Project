package com.smartinsole.ingestion.websocket;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.net.URI;
import java.util.Map;

/**
 * Verifies WebSocket session ownership during handshake to prevent IDOR hijacking of another customer's gait session.
 */
@Slf4j
@Component
public class WebSocketSessionHandshakeInterceptor implements HandshakeInterceptor {

    private final RestTemplate restTemplate;

    @Value("${customer.service.url:http://localhost:8082}")
    private String customerServiceUrl = "http://localhost:8082";

    @Value("${internal.service.key:smart-insole-internal-service-secret}")
    private String internalServiceKey = "smart-insole-internal-service-secret";

    @Autowired
    public WebSocketSessionHandshakeInterceptor(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    @Override
    public boolean beforeHandshake(
            ServerHttpRequest request,
            ServerHttpResponse response,
            WebSocketHandler wsHandler,
            Map<String, Object> attributes
    ) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            response.setStatusCode(HttpStatus.UNAUTHORIZED);
            return false;
        }

        attributes.put("ws_username", auth.getName());
        boolean isCustomer = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()));
        if (!isCustomer) {
            return true;
        }

        String ownCustomerId = auth.getDetails() instanceof String ? (String) auth.getDetails() : null;
        String sessionId = extractQueryParam(request.getURI(), "session_id");
        if (sessionId == null || sessionId.isBlank()) {
            return true;
        }

        try {
            String url = customerServiceUrl + "/api/v1/sessions/" + sessionId;
            HttpHeaders headers = new HttpHeaders();
            headers.set("X-Internal-Service-Key", internalServiceKey);
            ResponseEntity<Map<String, Object>> resp = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    new ParameterizedTypeReference<>() {}
            );
            Map<String, Object> body = resp.getBody();
            if (body != null && body.get("customerId") != null) {
                String ownerCustomerId = String.valueOf(body.get("customerId"));
                if (ownCustomerId == null || !ownCustomerId.equals(ownerCustomerId)) {
                    log.warn("Blocked WebSocket IDOR attempt by customer {} on session {} owned by {}",
                            ownCustomerId, sessionId, ownerCustomerId);
                    response.setStatusCode(HttpStatus.FORBIDDEN);
                    return false;
                }
            }
        } catch (HttpClientErrorException.NotFound ignored) {
            // Standalone / demo WebSocket session not persisted in customer-service DB -> allow
            return true;
        } catch (Exception ex) {
            log.warn("Could not verify session {} ownership with customer-service: {}", sessionId, ex.getMessage());
        }
        return true;
    }

    @Override
    public void afterHandshake(
            ServerHttpRequest request,
            ServerHttpResponse response,
            WebSocketHandler wsHandler,
            Exception exception
    ) {
        // No-op
    }

    private String extractQueryParam(URI uri, String key) {
        if (uri == null || uri.getQuery() == null) {
            return null;
        }
        for (String pair : uri.getQuery().split("&")) {
            String[] kv = pair.split("=", 2);
            if (kv.length == 2 && kv[0].equalsIgnoreCase(key)) {
                return kv[1];
            }
        }
        return null;
    }
}
