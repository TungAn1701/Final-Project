package com.smartinsole.gateway.config;

import com.smartinsole.gateway.security.JwtAuthenticationWebFilter;
import com.smartinsole.gateway.security.JwtUtils;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.WebFilterChainProxy;
import org.springframework.test.web.reactive.server.WebTestClient;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityConfigTest {

    @Test
    @DisplayName("SecurityWebFilterChain bean builds properly")
    void testSecurityWebFilterChainCreation() {
        JwtUtils jwtUtils = mock(JwtUtils.class);
        JwtAuthenticationWebFilter filter = new JwtAuthenticationWebFilter(jwtUtils);
        SecurityConfig config = new SecurityConfig(filter);

        ServerHttpSecurity http = ServerHttpSecurity.http();
        SecurityWebFilterChain chain = config.springSecurityFilterChain(http);
        assertNotNull(chain);
    }

    @Test
    @DisplayName("401 carries no WWW-Authenticate header, so browsers do not open their own sign-in dialog")
    void testUnauthorizedDoesNotTriggerBrowserLoginDialog() {
        JwtAuthenticationWebFilter filter = new JwtAuthenticationWebFilter(mock(JwtUtils.class));
        SecurityWebFilterChain chain = new SecurityConfig(filter).springSecurityFilterChain(ServerHttpSecurity.http());

        WebTestClient.bindToController(new Object())
                .webFilter(new WebFilterChainProxy(chain))
                .build()
                .get().uri("/api/v1/customers/CUST-8801")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().doesNotExist("WWW-Authenticate");
    }
}
