package com.habeshadrive.theorytest.security.filter;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

/** The rate limiter must key on an address the caller cannot choose. */
class RateLimitFilterTest {

    private static MockHttpServletRequest request(String remote, String forwardedFor) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr(remote);
        if (forwardedFor != null) r.addHeader("X-Forwarded-For", forwardedFor);
        return r;
    }

    @Test
    @DisplayName("Behind our proxy, the last X-Forwarded-For entry (what the proxy saw) is used")
    void behindProxy_usesLastHop() {
        assertThat(RateLimitFilter.getClientIP(request("172.18.0.5", "196.188.1.10"))).isEqualTo("196.188.1.10");
        // a client-written first entry is ignored
        assertThat(RateLimitFilter.getClientIP(request("172.18.0.5", "1.2.3.4, 196.188.1.10"))).isEqualTo("196.188.1.10");
    }

    @Test
    @DisplayName("A direct caller cannot pick its address with X-Forwarded-For")
    void directCaller_headerIgnored() {
        assertThat(RateLimitFilter.getClientIP(request("196.188.1.10", "9.9.9.9"))).isEqualTo("196.188.1.10");
    }

    @Test
    @DisplayName("Without the header the socket address is used")
    void noHeader() {
        assertThat(RateLimitFilter.getClientIP(request("172.18.0.5", null))).isEqualTo("172.18.0.5");
        assertThat(RateLimitFilter.getClientIP(request("127.0.0.1", " "))).isEqualTo("127.0.0.1");
    }

    @Test
    @DisplayName("Reporting a problem has its own hourly limit; other calls are not touched by it")
    void issueReportsAreLimitedPerHour() throws Exception {
        RateLimitFilter filter = new RateLimitFilter();
        ReflectionTestUtils.setField(filter, "apiRequestsPerMinute", 100);
        ReflectionTestUtils.setField(filter, "authRequestsPerMinute", 100);
        ReflectionTestUtils.setField(filter, "issueReportsPerHour", 2);

        assertThat(call(filter, "POST", "/api/v1/issues")).isEqualTo(200);
        assertThat(call(filter, "POST", "/api/v1/issues")).isEqualTo(200);
        assertThat(call(filter, "POST", "/api/v1/issues")).isEqualTo(429);
        assertThat(call(filter, "POST", "/api/v1/contact")).isEqualTo(200);
    }

    private static int call(RateLimitFilter filter, String method, String path) throws Exception {
        MockHttpServletRequest request = request("196.188.1.10", null);
        request.setMethod(method);
        request.setRequestURI(path);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response.getStatus();
    }
}
