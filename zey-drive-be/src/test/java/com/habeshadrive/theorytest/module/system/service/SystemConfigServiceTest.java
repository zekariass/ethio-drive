package com.habeshadrive.theorytest.module.system.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.module.payment.service.BillingSettings;
import com.habeshadrive.theorytest.module.system.domain.SystemConfig;
import com.habeshadrive.theorytest.module.system.dto.request.UpdateSystemConfigRequest;
import com.habeshadrive.theorytest.module.system.mapper.SystemMapper;
import com.habeshadrive.theorytest.module.system.repository.SystemConfigRepository;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SystemConfigServiceTest {

    private final SystemConfigRepository repository = mock(SystemConfigRepository.class);
    private final SystemConfigService service = new SystemConfigService(repository, mock(SystemMapper.class));

    private SystemConfig stored(String key, String value) {
        SystemConfig config = SystemConfig.builder().name(key).value(value).build();
        when(repository.findByConfigKey(key)).thenReturn(Optional.of(config));
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));
        return config;
    }

    @Test
    void helpVideoTakesAYouTubeLinkOrNothing() {
        SystemConfig config = stored(BillingSettings.HELP_VIDEO_URL, "");
        service.updateConfig(BillingSettings.HELP_VIDEO_URL, new UpdateSystemConfigRequest(" https://youtu.be/M7lc1UVf-VE "));
        assertThat(config.getValue()).isEqualTo("https://youtu.be/M7lc1UVf-VE");
        service.updateConfig(BillingSettings.HELP_VIDEO_URL, new UpdateSystemConfigRequest(""));
        assertThat(config.getValue()).isEmpty();
    }

    @Test
    void helpVideoRefusesOtherLinks() {
        stored(BillingSettings.HELP_VIDEO_URL, "");
        assertThatThrownBy(() -> service.updateConfig(BillingSettings.HELP_VIDEO_URL,
                new UpdateSystemConfigRequest("https://example.com/video"))).isInstanceOf(BadRequestException.class);
        verify(repository, never()).save(any());
    }

    @Test
    void otherSettingsCannotBeEmptied() {
        stored(BillingSettings.MAX_TRANSFER_AGE_HOURS, "48");
        assertThatThrownBy(() -> service.updateConfig(BillingSettings.MAX_TRANSFER_AGE_HOURS,
                new UpdateSystemConfigRequest(" "))).isInstanceOf(BadRequestException.class);
        verify(repository, never()).save(any());
    }
}
