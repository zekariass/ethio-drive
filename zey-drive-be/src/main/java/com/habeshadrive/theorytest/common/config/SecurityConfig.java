package com.habeshadrive.theorytest.common.config;

import com.habeshadrive.theorytest.security.filter.JwtAuthenticationFilter;
import com.habeshadrive.theorytest.security.filter.RateLimitFilter;
import com.habeshadrive.theorytest.security.service.CustomUserDetailsService;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {
    
    private final CustomUserDetailsService userDetailsService;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final RateLimitFilter rateLimitFilter;
    private final CorsConfigurationSource corsConfigurationSource;
    
    @Value("${app.security.bcrypt-strength}")
    private int bcryptStrength;
    
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(bcryptStrength);
    }
    
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }
    
    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(userDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }
    
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // Auth endpoints that require authentication
                        .requestMatchers("/api/v1/auth/upgrade").authenticated()
                        .requestMatchers("/api/v1/auth/change-password").authenticated()
                        // Public endpoints
                        .requestMatchers("/api/v1/auth/**").permitAll()
                        .requestMatchers("/api/v1/webhooks/**").permitAll()
                        .requestMatchers("/swagger-ui/**", "/api-docs/**", "/swagger-ui.html").permitAll()
                        .requestMatchers("/actuator/health").permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        
                        // Public read-only endpoints
                        .requestMatchers(HttpMethod.GET, "/api/v1/countries/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/jurisdictions/**").permitAll()
                        // BE-3: package list (CONTRACT §8) and lease verification keys (§6)
                        .requestMatchers(HttpMethod.GET, "/api/v1/subscription-packages", "/api/v1/subscription-packages/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/license/public-keys").permitAll()
                        // Referral share links: whether a code works, before the visitor signs in
                        .requestMatchers(HttpMethod.GET, "/api/v1/referrals/codes/*").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/content/jurisdictions/*/licence-categories").permitAll()
                        // BE-2: public content read API, content packs/manifest, local media files
                        .requestMatchers(HttpMethod.GET, "/api/v1/content/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/media/**").permitAll()
                        
                        // Guest contact endpoints (no authentication required)
                        .requestMatchers("/api/v1/guest/contact/**").permitAll()
                        
                        // "Report a problem" (website and app); signing in is optional and it is rate limited
                        .requestMatchers(HttpMethod.POST, "/api/v1/issues").permitAll()

                        // Admin endpoints. Content staff (DATA_ENTRY) reach the content API and the lists its
                        // pages read; everything else (users, billing, payment methods, packages, entitlements,
                        // support, settings…) is ADMIN only. The controllers repeat these rules in @PreAuthorize
                        // (AdminRoleRulesTest checks them), and the content API narrows DATA_ENTRY further.
                        // A co-owner is content staff (ROLE_DATA_ENTRY too) who may also: read the revenue totals,
                        // read payments and approve or reject waiting ones, read the payment methods, answer support
                        // messages, and manage referrals. All staff work with the issue list. Nothing else under /admin.
                        .requestMatchers("/api/v1/admin/content/**").hasAnyRole("ADMIN", "DATA_ENTRY")
                        .requestMatchers(HttpMethod.GET, "/api/v1/admin/languages/**",
                                "/api/v1/admin/licence-categories/**").hasAnyRole("ADMIN", "DATA_ENTRY")
                        .requestMatchers(HttpMethod.GET, "/api/v1/admin/billing/summary",
                                "/api/v1/admin/billing/payments",
                                "/api/v1/admin/billing/payment-settings").hasAnyRole("ADMIN", "CO_OWNER")
                        .requestMatchers(HttpMethod.POST, "/api/v1/admin/billing/payments/*/approve",
                                "/api/v1/admin/billing/payments/*/reject").hasAnyRole("ADMIN", "CO_OWNER")
                        .requestMatchers("/api/v1/admin/contact/**",
                                "/api/v1/admin/referrals/**").hasAnyRole("ADMIN", "CO_OWNER")
                        .requestMatchers("/api/v1/admin/issues", "/api/v1/admin/issues/**").hasAnyRole("ADMIN", "CO_OWNER", "DATA_ENTRY")
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        
                        // All other endpoints require authentication
                        .anyRequest().authenticated()
                )
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setContentType("application/json");
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.getWriter().write("{\"success\":false,\"error\":{\"code\":\"UNAUTHORIZED\",\"message\":\"Authentication required\"}}");
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setContentType("application/json");
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.getWriter().write("{\"success\":false,\"error\":{\"code\":\"FORBIDDEN\",\"message\":\"Insufficient permissions\"}}");
                        })
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        
        return http.build();
    }
}
