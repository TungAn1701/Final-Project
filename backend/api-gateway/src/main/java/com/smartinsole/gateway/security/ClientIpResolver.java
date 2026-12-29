package com.smartinsole.gateway.security;

import org.springframework.http.server.reactive.ServerHttpRequest;

import java.net.InetAddress;
import java.net.InetSocketAddress;

/**
 * Safely resolves client IP address while preventing X-Forwarded-For spoofing.
 * Only honors proxy headers when the immediate TCP peer is a trusted loopback or private-network reverse proxy (e.g., Nginx in Docker).
 */
public final class ClientIpResolver {

    private ClientIpResolver() {
    }

    public static String resolveClientIp(ServerHttpRequest request, boolean trustPrivateProxy) {
        if (request == null) {
            return "unknown";
        }
        InetSocketAddress remoteAddr = request.getRemoteAddress();
        InetAddress inetAddr = remoteAddr != null ? remoteAddr.getAddress() : null;
        String peerIp = inetAddr != null ? inetAddr.getHostAddress() : "unknown";

        if (trustPrivateProxy && isTrustedProxyAddress(inetAddr)) {
            String forwardedFor = request.getHeaders().getFirst("X-Forwarded-For");
            if (forwardedFor != null && !forwardedFor.isBlank()) {
                // The proxy appends the address it saw at the end; earlier entries come from the client and can be forged
                String[] hops = forwardedFor.split(",");
                for (int i = hops.length - 1; i >= 0; i--) {
                    String hop = hops[i].trim();
                    if (!hop.isBlank() && !hop.equals(peerIp)) {
                        return hop;
                    }
                }
            }
            String realIp = request.getHeaders().getFirst("X-Real-IP");
            if (realIp != null && !realIp.isBlank()) {
                return realIp.trim();
            }
        }
        return peerIp;
    }

    static boolean isTrustedProxyAddress(InetAddress addr) {
        if (addr == null) {
            return false;
        }
        return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress();
    }
}
