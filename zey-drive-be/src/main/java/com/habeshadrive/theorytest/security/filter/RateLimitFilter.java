package com.habeshadrive.theorytest.security.filter;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    
    @Value("${app.rate-limit.auth-requests-per-minute}")
    private int authRequestsPerMinute;
    
    @Value("${app.rate-limit.api-requests-per-minute}")
    private int apiRequestsPerMinute;
    
    private final Map<String, Bucket> authBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> apiBuckets = new ConcurrentHashMap<>();
    
    @Override
    protected void doFilterInternal(HttpServletRequest request, 
                                   HttpServletResponse response, 
                                   FilterChain filterChain) throws ServletException, IOException {
        String clientIp = getClientIP(request);
        String path = request.getRequestURI();
        
        Bucket bucket;
        // Strict bucket for credential endpoints. The method list and token refresh run on every app
        // launch, so they use the general bucket (users behind a carrier NAT share one IP).
        if (path.startsWith("/api/v1/auth") && !path.startsWith("/api/v1/auth/methods")
                && !path.startsWith("/api/v1/auth/refresh")) {
            bucket = authBuckets.computeIfAbsent(clientIp, k -> createBucket(authRequestsPerMinute));
        } else {
            bucket = apiBuckets.computeIfAbsent(clientIp, k -> createBucket(apiRequestsPerMinute));
        }
        
        if (bucket.tryConsume(1)) {
            filterChain.doFilter(request, response);
        } else {
            response.setStatus(429);
            response.getWriter().write("{\"success\":false,\"error\":{\"code\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Too many requests. Please try again later.\"}}");
        }
    }
    
    private Bucket createBucket(int requestsPerMinute) {
        Bandwidth limit = Bandwidth.classic(requestsPerMinute, Refill.intervally(requestsPerMinute, Duration.ofMinutes(1)));
        return Bucket.builder().addLimit(limit).build();
    }
    
    private String getClientIP(HttpServletRequest request) {
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader == null) {
            return request.getRemoteAddr();
        }
        return xfHeader.split(",")[0];
    }
}
