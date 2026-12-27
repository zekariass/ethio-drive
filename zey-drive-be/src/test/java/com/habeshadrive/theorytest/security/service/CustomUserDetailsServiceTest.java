package com.habeshadrive.theorytest.security.service;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;

import static org.assertj.core.api.Assertions.assertThat;

class CustomUserDetailsServiceTest {

    @Test
    void aCoOwnerIsAlsoContentStaffSoEveryContentLimitApplies() {
        assertThat(CustomUserDetailsService.authorities("co_owner"))
                .extracting(GrantedAuthority::getAuthority)
                .containsExactlyInAnyOrder("ROLE_CO_OWNER", "ROLE_DATA_ENTRY");
    }

    @Test
    void theOtherRolesHaveOnlyTheirOwnAuthority() {
        for (String role : new String[]{"student", "data_entry", "admin"}) {
            assertThat(CustomUserDetailsService.authorities(role))
                    .extracting(GrantedAuthority::getAuthority)
                    .containsExactly("ROLE_" + role.toUpperCase());
        }
    }
}
