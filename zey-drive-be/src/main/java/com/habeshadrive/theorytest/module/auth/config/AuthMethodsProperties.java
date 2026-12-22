package com.habeshadrive.theorytest.module.auth.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Which sign-in methods learners may use (env AUTH_*_ENABLED). Clients read them from
 * GET /api/v1/auth/methods and show only the enabled ones; the API enforces them too.
 * Staff (admin, data_entry) can always sign in to the backoffice with email + password.
 */
@Configuration
@ConfigurationProperties(prefix = "app.auth.methods")
@Getter
@Setter
public class AuthMethodsProperties {

    /** Phone number + SMS one-time code (SMS Ethiopia). */
    private boolean phone = true;
    private boolean google = true;
    private boolean apple = true;
    /** Email + password for learners (register, login, password reset). */
    private boolean email = false;
    /** Use the app without an account. Existing guest sessions keep working when this is turned off. */
    private boolean guest = false;
}
