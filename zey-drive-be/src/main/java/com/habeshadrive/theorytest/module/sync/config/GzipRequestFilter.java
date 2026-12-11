package com.habeshadrive.theorytest.module.sync.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Enumeration;
import java.util.zip.GZIPInputStream;

/**
 * Accepts {@code Content-Encoding: gzip} request bodies on {@code /api/v1/sync/**} (CONTRACT §7).
 * The body is inflated up to {@link #MAX_INFLATED_BYTES}; larger bodies get 413.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class GzipRequestFilter extends OncePerRequestFilter {

    static final int MAX_INFLATED_BYTES = 20 * 1024 * 1024;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String enc = request.getHeader("Content-Encoding");
        return enc == null || !enc.toLowerCase().contains("gzip") || !request.getRequestURI().startsWith("/api/v1/sync/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        byte[] inflated;
        try (InputStream in = new GZIPInputStream(request.getInputStream())) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > MAX_INFLATED_BYTES) {
                    response.sendError(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE, "Inflated body too large");
                    return;
                }
            }
            inflated = out.toByteArray();
        } catch (IOException e) {
            response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            response.setContentType("application/json");
            response.getWriter().write("{\"success\":false,\"error\":{\"code\":\"BAD_REQUEST\",\"message\":\"Invalid gzip body\"}}");
            return;
        }
        chain.doFilter(new InflatedRequest(request, inflated), response);
    }

    private static final class InflatedRequest extends HttpServletRequestWrapper {
        private final byte[] body;

        InflatedRequest(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream in = new ByteArrayInputStream(body);
            return new ServletInputStream() {
                @Override public boolean isFinished() { return in.available() == 0; }
                @Override public boolean isReady() { return true; }
                @Override public void setReadListener(ReadListener listener) { }
                @Override public int read() { return in.read(); }
                @Override public int read(byte[] b, int off, int len) { return in.read(b, off, len); }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }

        @Override
        public int getContentLength() {
            return body.length;
        }

        @Override
        public long getContentLengthLong() {
            return body.length;
        }

        @Override
        public String getHeader(String name) {
            if ("Content-Encoding".equalsIgnoreCase(name)) return null;
            if ("Content-Length".equalsIgnoreCase(name)) return String.valueOf(body.length);
            return super.getHeader(name);
        }

        @Override
        public Enumeration<String> getHeaders(String name) {
            if ("Content-Encoding".equalsIgnoreCase(name)) return Collections.emptyEnumeration();
            if ("Content-Length".equalsIgnoreCase(name)) return Collections.enumeration(java.util.List.of(String.valueOf(body.length)));
            return super.getHeaders(name);
        }
    }
}
