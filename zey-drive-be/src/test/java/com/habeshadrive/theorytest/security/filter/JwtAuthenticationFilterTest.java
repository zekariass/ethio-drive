package com.habeshadrive.theorytest.security.filter;

import com.habeshadrive.theorytest.security.jwt.JwtTokenProvider;
import com.habeshadrive.theorytest.security.service.CustomUserDetailsService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.context.SecurityContextHolder;

import java.io.IOException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtTokenProvider tokenProvider;

    @Mock
    private CustomUserDetailsService userDetailsService;

    @InjectMocks
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @Test
    @DisplayName("Refresh endpoint is skipped by JWT filter (shouldNotFilter returns true)")
    void refreshEndpoint_isSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/auth/refresh");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
    }

    @Test
    @DisplayName("Guest login endpoint is skipped by JWT filter")
    void guestLoginEndpoint_isSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/auth/guest");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
    }

    @Test
    @DisplayName("Protected API endpoint is NOT skipped by JWT filter")
    void protectedEndpoint_isNotSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/categories");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isFalse();
    }

    @Test
    @DisplayName("Protected API with expired access token does not set authentication")
    void protectedApi_expiredAccessToken_noAuthentication() throws ServletException, IOException {
        HttpServletRequest request = mock(HttpServletRequest.class);
        org.springframework.mock.web.MockHttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
        FilterChain filterChain = mock(FilterChain.class);

        lenient().when(request.getServletPath()).thenReturn("/api/v1/categories");
        when(request.getHeader("Authorization")).thenReturn("Bearer expired.jwt.token");
        when(tokenProvider.validateToken("expired.jwt.token")).thenReturn(false);

        SecurityContextHolder.clearContext();

        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        // The filter answers 401 itself and stops the chain (current behaviour of JwtAuthenticationFilter)
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_UNAUTHORIZED);
        verify(filterChain, never()).doFilter(any(), any());
        verifyNoInteractions(userDetailsService);
    }

    @Test
    @DisplayName("A refresh token sent as Bearer is refused with 401")
    void protectedApi_refreshTokenAsBearer_refused() throws ServletException, IOException {
        HttpServletRequest request = mock(HttpServletRequest.class);
        org.springframework.mock.web.MockHttpServletResponse response = new org.springframework.mock.web.MockHttpServletResponse();
        FilterChain filterChain = mock(FilterChain.class);

        lenient().when(request.getServletPath()).thenReturn("/api/v1/users/me");
        when(request.getHeader("Authorization")).thenReturn("Bearer valid.refresh.token");
        when(tokenProvider.validateToken("valid.refresh.token")).thenReturn(true);
        when(tokenProvider.isAccessToken("valid.refresh.token")).thenReturn(false);

        SecurityContextHolder.clearContext();

        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getStatus()).isEqualTo(HttpServletResponse.SC_UNAUTHORIZED);
        verify(filterChain, never()).doFilter(any(), any());
        verifyNoInteractions(userDetailsService);
    }

    @Test
    @DisplayName("Refresh endpoint accepts request without any access token")
    void refreshEndpoint_acceptsRequestWithoutAccessToken() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/auth/refresh");

        // shouldNotFilter returns true → filter is entirely skipped
        // The controller authenticates using the refresh token in the body, not the access token
        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
    }

    @Test
    @DisplayName("Refresh endpoint is not blocked when Authorization header contains expired access token")
    void refreshEndpoint_notBlockedByExpiredAccessTokenInHeader() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/auth/refresh");

        // Even if the client sends an expired access token in the Authorization header,
        // shouldNotFilter returns true so the filter never runs → no 401 from filter
        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
        // tokenProvider is never called because the filter is skipped
        verifyNoInteractions(tokenProvider);
    }

    @Test
    @DisplayName("RevenueCat webhook endpoint is skipped by JWT filter")
    void revenueCatWebhook_isSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/webhooks/revenuecat");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
        verifyNoInteractions(tokenProvider);
    }

    @Test
    @DisplayName("Stripe webhook endpoint is skipped by JWT filter")
    void stripeWebhook_isSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/webhooks/stripe");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isTrue();
        verifyNoInteractions(tokenProvider);
    }

    @Test
    @DisplayName("Normal API route is NOT skipped by JWT filter (still requires JWT)")
    void normalApiRoute_isNotSkippedByJwtFilter() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getServletPath()).thenReturn("/api/v1/jurisdictions/1/entitlements/status");

        boolean shouldSkip = jwtAuthenticationFilter.shouldNotFilter(request);

        assertThat(shouldSkip).isFalse();
    }
}
