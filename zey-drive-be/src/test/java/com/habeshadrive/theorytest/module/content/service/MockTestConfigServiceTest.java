package com.habeshadrive.theorytest.module.content.service;

import com.habeshadrive.theorytest.module.content.domain.LicenceCategory;
import com.habeshadrive.theorytest.module.content.domain.MockTestConfig;
import com.habeshadrive.theorytest.module.content.repository.LicenceCategoryRepository;
import com.habeshadrive.theorytest.module.content.repository.MockTestConfigRepository;
import com.habeshadrive.theorytest.module.subscription.service.FreeUsageService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/** "All" means no filter, and a category without its own mock-test rules still gets rules. */
class MockTestConfigServiceTest {

    private final MockTestConfigRepository configs = mock(MockTestConfigRepository.class);
    private final MockTestConfigService service = new MockTestConfigService(configs, mock(FreeUsageService.class));

    @Test
    void ownConfigurationFirst() {
        MockTestConfig own = MockTestConfig.builder().id(7L).build();
        when(configs.findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(1L, 11L)).thenReturn(Optional.of(own));
        assertSame(own, service.resolve(1L, 11L).orElseThrow());
        verify(configs, never()).findActiveDefaultFirst(anyLong());
    }

    @Test
    void fallsBackWhenTheCategoryHasNone() {
        MockTestConfig first = MockTestConfig.builder().id(1L).build();
        when(configs.findByJurisdictionIdAndLicenceCategoryIdAndActiveTrue(1L, 11L)).thenReturn(Optional.empty());
        when(configs.findActiveDefaultFirst(1L)).thenReturn(List.of(first, MockTestConfig.builder().id(2L).build()));
        assertSame(first, service.resolve(1L, 11L).orElseThrow());
    }

    @Test
    void allTurnsTheFilterOff() {
        LicenceCategoryRepository categories = mock(LicenceCategoryRepository.class);
        when(categories.contentFilter(any())).thenCallRealMethod();
        when(categories.findById(11L)).thenReturn(Optional.of(LicenceCategory.builder().id(11L).code("ALL").build()));
        when(categories.findById(2L)).thenReturn(Optional.of(LicenceCategory.builder().id(2L).code("AUTO").build()));
        assertNull(categories.contentFilter(null));
        assertNull(categories.contentFilter(11L));
        assertEquals(2L, categories.contentFilter(2L));
    }
}
