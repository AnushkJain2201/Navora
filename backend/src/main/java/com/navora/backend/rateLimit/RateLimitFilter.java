package com.navora.backend.rateLimit; // <-- change to match your project's package

import java.io.IOException;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Refuses requests with HTTP 429 when a caller is using the AI endpoints
 * (which cost real money) or the login/register endpoints (brute-force target) too often.
 *
 * NOTE: this class is deliberately NOT annotated with @Component. SecurityConfig creates it
 * and places it in the security filter chain, so Spring Boot does not also register it a second time.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    // !! Check these against your controllers (see the grep command in the instructions). !!
    private static final String[] AI_PATHS = {
            "/api/chat/ask/**",
            "/api/scans/identify",
            "/api/trips/plan"
    };
    private static final String[] AUTH_PATHS = {
            "/api/auth/login",
            "/api/auth/register"
    };

    private final AntPathMatcher matcher = new AntPathMatcher();
    private final RateLimiter limiter;

    public RateLimitFilter(RateLimiter limiter) {
        this.limiter = limiter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        // Only POST requests are limited; everything else (GET pages, health checks) passes straight through.
        return !limiter.isEnabled() || !HttpMethod.POST.matches(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        long retryAfterSeconds = 0;

        if (matchesAny(AI_PATHS, path)) {
            retryAfterSeconds = limiter.checkAi(identity(request));
        } else if (matchesAny(AUTH_PATHS, path)) {
            retryAfterSeconds = limiter.checkAuth(clientIp(request));
        }

        if (retryAfterSeconds > 0) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"status\":429,\"message\":\"Too many requests. Please try again in "
                    + retryAfterSeconds + " seconds.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean matchesAny(String[] patterns, String path) {
        for (String pattern : patterns) {
            if (matcher.match(pattern, path)) {
                return true;
            }
        }
        return false;
    }

    /** A logged-in user is limited by username; an anonymous caller falls back to their IP address. */
    private String identity(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
            return "user:" + auth.getName();
        }
        return "ip:" + clientIp(request);
    }

    /**
     * The real visitor's IP. Behind Caddy and nginx, request.getRemoteAddr() is the proxy's address,
     * so we read the first entry of X-Forwarded-For, which Caddy sets to the visitor's address.
     */
    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}