package com.example.demo.controller;

import static com.example.demo.constant.Constant.LOG_PREFIX;

import java.io.IOException;
import java.security.KeyFactory;
import java.security.NoSuchAlgorithmException;
import java.security.PublicKey;
import java.security.spec.InvalidKeySpecException;
import java.security.spec.KeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.example.demo.model.User;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class AuthenticationFilter extends OncePerRequestFilter {

    private static final String CLASS_NAME = AuthenticationFilter.class.getSimpleName();

    private final PublicKey publicKey;

    public AuthenticationFilter(PublicKey publicKey) {
        this.publicKey = publicKey;
    }

    private boolean isLocalRequest(HttpServletRequest request){
        String addr = request.getRemoteAddr();
        if (addr == null || addr.isBlank()) {
            return false;
        }

        addr = addr.trim();
        if (addr.startsWith("[") && addr.endsWith("]")) {
            addr = addr.substring(1, addr.length() - 1);
        }
        if (addr.contains("%")) {
            addr = addr.substring(0, addr.indexOf('%'));
        }
        if (addr.startsWith("::ffff:")) {
            addr = addr.substring("::ffff:".length());
        }

        if (addr.equals("127.0.0.1") || addr.equals("::1") || addr.equals("0:0:0:0:0:0:0:1") || addr.equalsIgnoreCase("localhost")) {
            return true;
        }

        if (addr.startsWith("192.168.") || addr.startsWith("10.")) {
            return true;
        }

        if (addr.startsWith("172.")) {
            String[] octets = addr.split("\\.");
            if (octets.length == 4) {
                try {
                    int secondOctet = Integer.parseInt(octets[1]);
                    return secondOctet >= 16 && secondOctet <= 31;
                } catch (NumberFormatException ignored) {
                    return false;
                }
            }
        }

        return false;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String authHeader = request.getHeader("Authorization");
        String uri = request.getRequestURI();
        log.info("Filtering request: {}", uri);

        // Allow /login from anywhere
        if (uri.startsWith("/login") || uri.startsWith("/v3/api-docs")) {
            filterChain.doFilter(request, response);
            return;
        }

        // Allow /publicKey and /create only from local network
        if (uri.startsWith("/publicKey") || uri.startsWith("/create")
                || uri.startsWith("/h2-console") || uri.startsWith("/admin")){
            if (isLocalRequest(request)){
                filterChain.doFilter(request, response);
                return;
            }
            SecurityContextHolder.clearContext();
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            log.info("{} -- {} Blocking remote request to local-only endpoint: {}", LOG_PREFIX, CLASS_NAME, uri);
            return;
        }

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            SecurityContextHolder.clearContext();
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            log.info("{} -- {} Filtering out unauthorized request: no auth header", LOG_PREFIX, CLASS_NAME);
            return;
        }

        try {
            String rawJwt = authHeader.substring(7);
            Claims claims = Jwts.parser()
                    .verifyWith(publicKey)
                    .build()
                    .parseSignedClaims(rawJwt)
                    .getPayload();

            if (claims.containsKey("userID")){
                String userId = claims.get("userID", String.class);
                log.info("USER: {}", userId);
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(userId, null, List.of());
                SecurityContextHolder.getContext().setAuthentication(auth);
                filterChain.doFilter(request, response);
                return;
            }
            throw new JwtException("Missing userID claim");
        } catch (JwtException e) {
            log.error("{} -- {} Error authenticating user: {}", LOG_PREFIX, CLASS_NAME, e.getMessage());
            SecurityContextHolder.clearContext();
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        }
    }

}
