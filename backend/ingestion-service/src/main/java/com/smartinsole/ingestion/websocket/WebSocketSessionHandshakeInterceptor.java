package com.smartinsole.ingestion.websocket;

import com.smartinsole.ingestion.security.SessionAccessGuard;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/**
 * Verifies WebSocket session ownership during handshake to prevent IDOR hijacking of another customer's gait session.
 * The verified session_id and foot_side are stored as attributes; the handler uses only those.
 */
@Component
public class WebSocketSessionHandshakeInterceptor implements HandshakeInterceptor {

    private final SessionAccessGuard accessGuard;

    public WebSocketSessionHandshakeInterceptor(SessionAccessGuard accessGuard) {
        this.accessGuard = accessGuard;
    }

    @Override
    public boolean beforeHandshake(
            ServerHttpRequest request,
            ServerHttpResponse response,
            WebSocketHandler wsHandler,
            Map<String, Object> attributes
    ) {
        String sessionId;
        String footSide;
        try {
            sessionId = WsQueryParams.single(request.getURI(), "session_id");
            footSide = WsQueryParams.single(request.getURI(), "foot_side");
        } catch (IllegalArgumentException ex) {
            response.setStatusCode(HttpStatus.BAD_REQUEST);
            return false;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        HttpStatus access = accessGuard.check(sessionId, auth);
        if (access != HttpStatus.OK) {
            response.setStatusCode(access);
            return false;
        }
        attributes.put("ws_username", auth.getName());
        attributes.put("session_id", sessionId);
        attributes.put("foot_side", footSide != null ? footSide : "right");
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
}
