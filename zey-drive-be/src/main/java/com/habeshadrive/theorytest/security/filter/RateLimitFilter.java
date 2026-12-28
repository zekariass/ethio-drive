package com.habeshadrive.theorytest.security.filter;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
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
import java.net.InetAddress;
import java.time.Duration;

@Slf4j
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    
    @Value("${app.rate-limit.auth-requests-per-minute}")
    private int authRequestsPerMinute;
    
    @Value("${app.rate-limit.api-requests-per-minute}")
    private int apiRequestsPerMinute;
    
    // One bucket per client IP. Buckets idle for 10 minutes are dropped (a full minute's refill has long
    // happened by then), so memory stays bounded however many addresses call us.
    private final Cache<String, Bucket> authBuckets = newBucketCache();
    private final Cache<String, Bucket> apiBuckets = newBucketCache();

    // "Report a problem" needs no account, so it has its own hourly limit. Generous, because many phones
    // share one carrier address.
    @Value("${app.rate-limit.issue-reports-per-hour:30}")
    private int issueReportsPerHour = 30;
    private final Cache<String, Bucket> issueBuckets = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofHours(1)).maximumSize(100_000).build();

    private static Cache<String, Bucket> newBucketCache() {
        return Caffeine.newBuilder().expireAfterAccess(Duration.ofMinutes(10)).maximumSize(200_000).build();
    }
    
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
            bucket = authBuckets.get(clientIp, k -> createBucket(authRequestsPerMinute));
        } else {
            bucket = apiBuckets.get(clientIp, k -> createBucket(apiRequestsPerMinute));
        }
        
        boolean reportsIssue = "POST".equals(request.getMethod()) && path.equals("/api/v1/issues");
        if (bucket.tryConsume(1)
                && (!reportsIssue || issueBuckets.get(clientIp, k -> createIssueBucket()).tryConsume(1))) {
            filterChain.doFilter(request, response);
        } else {
            response.setStatus(429);
            response.getWriter().write("{\"success\":false,\"error\":{\"code\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Too many requests. Please try again later.\"}}");
        }
    }
    
    private Bucket createIssueBucket() {
        Bandwidth limit = Bandwidth.classic(issueReportsPerHour, Refill.intervally(issueReportsPerHour, Duration.ofHours(1)));
        return Bucket.builder().addLimit(limit).build();
    }

    private Bucket createBucket(int requestsPerMinute) {
        Bandwidth limit = Bandwidth.classic(requestsPerMinute, Refill.intervally(requestsPerMinute, Duration.ofMinutes(1)));
        return Bucket.builder().addLimit(limit).build();
    }
    
    /**
     * The caller's IP. X-Forwarded-For is believed only when the request came from our own proxy (Caddy, on
     * the private Docker network), and then only its last entry: the address the proxy itself saw. Earlier
     * entries are written by the client and could be anything, which would let a caller pick a fresh
     * bucket for every request.
     */
    static String getClientIP(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader == null || xfHeader.isBlank() || !isPrivateAddress(remote)) {
            return remote;
        }
        String[] hops = xfHeader.split(",");
        if (hops.length == 0) { // the header was only commas
            return remote;
        }
        String last = hops[hops.length - 1].trim();
        return last.isEmpty() ? remote : last;
    }

    private static boolean isPrivateAddress(String ip) {
        // Only IP literals are parsed, so getByName never does a DNS lookup here.
        if (ip == null || !ip.matches("[0-9A-Fa-f:.]+")) {
            return false;
        }
        try {
            InetAddress a = InetAddress.getByName(ip);
            return a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress()
                    || (a.getAddress().length == 16 && (a.getAddress()[0] & 0xfe) == 0xfc); // IPv6 unique local
        } catch (java.net.UnknownHostException e) {
            return false;
        }
    }
}
