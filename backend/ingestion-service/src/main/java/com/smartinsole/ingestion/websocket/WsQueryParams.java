package com.smartinsole.ingestion.websocket;

import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** Reads WebSocket query parameters the same way everywhere; a repeated parameter is rejected as ambiguous. */
final class WsQueryParams {

    private WsQueryParams() {
    }

    static String single(URI uri, String name) {
        if (uri == null) {
            return null;
        }
        List<String> values = UriComponentsBuilder.fromUri(uri).build().getQueryParams().get(name);
        if (values == null || values.isEmpty()) {
            return null;
        }
        if (values.size() > 1) {
            throw new IllegalArgumentException("Repeated query parameter: " + name);
        }
        String value = values.get(0);
        return value == null || value.isBlank() ? null : URLDecoder.decode(value, StandardCharsets.UTF_8);
    }
}
