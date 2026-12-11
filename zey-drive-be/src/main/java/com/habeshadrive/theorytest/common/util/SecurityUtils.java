package com.habeshadrive.theorytest.common.util;

import com.habeshadrive.theorytest.common.exception.UnauthorizedException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Utility class for security-related operations
 */
@Component
public class SecurityUtils {
    
    /**
     * Extract user ID from authenticated UserDetails.
     * UserDetails.username contains the user UUID string (set by JwtAuthenticationFilter).
     */
    public UUID getUserIdFromUserDetails(UserDetails userDetails) {
        if (userDetails == null) {
            throw new UnauthorizedException("User not authenticated");
        }
        
        try {
            return UUID.fromString(userDetails.getUsername());
        } catch (IllegalArgumentException e) {
            throw new UnauthorizedException("Invalid user principal");
        }
    }
}
