package com.habeshadrive.theorytest.common.i18n;

import com.habeshadrive.theorytest.module.compliance.domain.Language;
import com.habeshadrive.theorytest.module.compliance.repository.LanguageRepository;
import com.habeshadrive.theorytest.module.user.repository.UserSettingsRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Resolves the content language of the current request (CONTRACT §1):
 * {@code ?lang=} → {@code Accept-Language} → the user's {@code preferred_language} setting → {@code am}.
 * The result is limited to languages with {@code is_content_enabled = true}; anything else resolves to {@code am}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ContentLanguageResolver {

    public static final String PARAM = "lang";
    public static final String USER_SETTING = "preferred_language";
    private static final String REQUEST_ATTR = ContentLanguageResolver.class.getName() + ".lang";
    private static final long CACHE_TTL_MS = 60_000;

    private final LanguageRepository languageRepository;
    private final UserSettingsRepository userSettingsRepository;

    private volatile Set<String> enabledCache;
    private volatile long enabledCacheAt;

    /** Content language for the current HTTP request (memoised per request). Outside a request: {@code am}. */
    public String resolve() {
        HttpServletRequest request = currentRequest();
        if (request == null) {
            return TextResolver.SOURCE_LANGUAGE;
        }
        Object cached = request.getAttribute(REQUEST_ATTR);
        if (cached instanceof String s) {
            return s;
        }
        String lang = doResolve(request);
        request.setAttribute(REQUEST_ATTR, lang);
        return lang;
    }

    /** Resolve an explicit code (e.g. a pack build): returns it when content-enabled, else {@code am}. */
    public String resolve(String explicit) {
        String normalized = normalize(explicit);
        return normalized != null && enabledLanguages().contains(normalized) ? normalized : TextResolver.SOURCE_LANGUAGE;
    }

    public Set<String> enabledLanguages() {
        Set<String> cache = enabledCache;
        if (cache == null || System.currentTimeMillis() - enabledCacheAt > CACHE_TTL_MS) {
            try {
                cache = languageRepository.findByIsContentEnabledTrueAndDeletedAtIsNullOrderBySortOrderAsc().stream()
                        .map(Language::getCode)
                        .collect(Collectors.toCollection(java.util.LinkedHashSet::new));
            } catch (RuntimeException e) {
                log.warn("Could not load content-enabled languages, using am only: {}", e.getMessage());
                cache = Set.of();
            }
            if (cache.isEmpty()) {
                cache = Set.of(TextResolver.SOURCE_LANGUAGE);
            }
            enabledCache = cache;
            enabledCacheAt = System.currentTimeMillis();
        }
        return cache;
    }

    /** Clears the enabled-language cache (call after an admin edits languages). */
    public void evictCache() {
        enabledCache = null;
    }

    private String doResolve(HttpServletRequest request) {
        Set<String> enabled = enabledLanguages();

        String param = normalize(request.getParameter(PARAM));
        if (param != null) {
            // An explicit request wins; if the language is not content-enabled we serve Amharic.
            return enabled.contains(param) ? param : TextResolver.SOURCE_LANGUAGE;
        }

        String header = request.getHeader("Accept-Language");
        if (header != null && !header.isBlank()) {
            try {
                for (Locale.LanguageRange range : Locale.LanguageRange.parse(header)) {
                    String code = normalize(range.getRange());
                    if (code != null && enabled.contains(code)) {
                        return code;
                    }
                }
            } catch (IllegalArgumentException ignored) {
                // malformed header: ignore
            }
        }

        UUID userId = currentUserId();
        if (userId != null) {
            try {
                String pref = userSettingsRepository.findByUserIdAndSettingName(userId, USER_SETTING)
                        .map(s -> normalize(s.getSettingValue()))
                        .orElse(null);
                if (pref != null && enabled.contains(pref)) {
                    return pref;
                }
            } catch (RuntimeException e) {
                log.debug("Could not read language preference: {}", e.getMessage());
            }
        }
        return TextResolver.SOURCE_LANGUAGE;
    }

    /** "am-ET" → "am", "*" → null. */
    static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String s = raw.trim().toLowerCase(Locale.ROOT);
        if (s.isEmpty() || s.equals("*")) {
            return null;
        }
        int dash = s.indexOf('-');
        if (dash < 0) {
            dash = s.indexOf('_');
        }
        return dash > 0 ? s.substring(0, dash) : s;
    }

    private static HttpServletRequest currentRequest() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        return attrs instanceof ServletRequestAttributes sra ? sra.getRequest() : null;
    }

    private static UUID currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof UserDetails ud)) {
            return null;
        }
        try {
            return UUID.fromString(ud.getUsername());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Languages list for admin screens / coverage, ordered. */
    public List<Language> allLanguages() {
        return languageRepository.findByDeletedAtIsNullOrderBySortOrderAsc();
    }
}
