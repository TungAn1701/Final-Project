package com.smartinsole.ingestion.config;

import com.smartinsole.ingestion.websocket.InsoleWebSocketHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final InsoleWebSocketHandler insoleWebSocketHandler;

    @Value("${cors.allowed-origins:http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173}")
    private String[] allowedOrigins = new String[]{
            "http://localhost:5173",
            "http://localhost:3000",
            "http://127.0.0.1:5173"
    };

    public WebSocketConfig(InsoleWebSocketHandler insoleWebSocketHandler) {
        this.insoleWebSocketHandler = insoleWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(insoleWebSocketHandler, "/ws/sensor-stream")
                .setAllowedOriginPatterns(allowedOrigins);
    }
}
