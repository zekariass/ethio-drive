package com.habeshadrive.theorytest.common.util;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.List;
import java.util.UUID;

/** The authenticated user's id, or null on anonymous (permitAll) requests. */
public final class CurrentUser {

    private CurrentUser() {
    }

    public static UUID idOrNull() {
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

    /** True for content staff (ADMIN or DATA_ENTRY): they read locked content in full, to preview it. */
    public static boolean isStaff() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()) || "ROLE_DATA_ENTRY".equals(a.getAuthority()));
    }

    /** True only for ADMIN. Content staff (DATA_ENTRY) edit wording; free access, publishing and structure stay with admins. */
    public static boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }

    /** True for a co-owner, who approves payments under tighter rules than an admin. */
    public static boolean isCoOwner() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CO_OWNER".equals(a.getAuthority()));
    }

    /** "admin", "data_entry" or null, for the content change log. A co-owner's edits are content staff edits. */
    public static String roleOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        List<String> roles = auth.getAuthorities().stream().map(a -> a.getAuthority())
                .filter(a -> a.startsWith("ROLE_")).map(a -> a.substring(5).toLowerCase()).toList();
        if (roles.contains("data_entry")) {
            return "data_entry";
        }
        return roles.stream().findFirst().orElse(null);
    }
}
