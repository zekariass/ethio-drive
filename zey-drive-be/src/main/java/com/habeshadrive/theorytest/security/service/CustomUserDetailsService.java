package com.habeshadrive.theorytest.security.service;

import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {
    
    private final UserRepository userRepository;
    
    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));
        
        return buildUserDetails(user);
    }

    /** Used for every request with a token, so a deactivated account loses access at once. */
    @Transactional(readOnly = true)
    public UserDetails loadUserById(UUID userId) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + userId));
        if (user.isDeactivated()) {
            throw new DisabledException("Account is deactivated: " + userId);
        }
        
        return buildUserDetails(user);
    }

    /**
     * A co-owner is content staff who may also read the revenue totals, so they carry ROLE_DATA_ENTRY too:
     * every content rule and limit applies to them without naming the role.
     */
    static List<SimpleGrantedAuthority> authorities(String role) {
        SimpleGrantedAuthority own = new SimpleGrantedAuthority("ROLE_" + role.toUpperCase(Locale.ROOT));
        return "co_owner".equalsIgnoreCase(role)
                ? List.of(own, new SimpleGrantedAuthority("ROLE_DATA_ENTRY"))
                : List.of(own);
    }

    private UserDetails buildUserDetails(User user) {
        return org.springframework.security.core.userdetails.User.builder()
                .username(user.getId().toString())
                .password(user.getPassword() != null ? user.getPassword() : "")
                .authorities(authorities(user.getRole()))
                .accountExpired(false)
                .accountLocked(false)
                .credentialsExpired(false)
                .disabled(user.getDeletedAt() != null)
                .build();
    }
}
