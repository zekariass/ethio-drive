package com.habeshadrive.theorytest.module.auth.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

/**
 * Which sign-in methods learners may use (env AUTH_*_ENABLED). Clients read them from
 * GET /api/v1/auth/methods and show only the enabled ones; the API enforces them too.
 * Staff (admin, data_entry, co_owner) sign in like everyone else; the API also always accepts their email + password.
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
    /** Email + 6-digit code sent by email (ZeptoMail); no password. Clients read it as "emailCode". */
    private boolean emailCode = true;
    /** Use the app without an account. Existing guest sessions keep working when this is turned off. */
    private boolean guest = false;
    /**
     * Store-review accounts (env AUTH_REVIEW_EMAILS, comma separated). These emails may use
     * email + password even when learner email sign-in is off, so a reviewer who cannot
     * receive an Ethiopian SMS can sign in. Empty = nobody.
     */
    private List<String> reviewEmails = new ArrayList<>();
}
