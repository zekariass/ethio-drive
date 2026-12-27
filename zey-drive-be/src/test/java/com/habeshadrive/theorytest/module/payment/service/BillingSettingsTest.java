package com.habeshadrive.theorytest.module.payment.service;

import com.habeshadrive.theorytest.module.payment.config.BillingProperties;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BillingSettingsTest {

    private int hoursFor(String stored) {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.query(anyString(), any(ResultSetExtractor.class), eq(BillingSettings.MAX_TRANSFER_AGE_HOURS))).thenReturn(stored);
        BillingProperties props = new BillingProperties();
        props.setMaxTransferAgeHours(48);
        return new BillingSettings(jdbc, props).maxTransferAgeHours();
    }

    @Test
    void usesTheSettingWhenItIsAValidNumberOfHours() {
        assertThat(hoursFor("72")).isEqualTo(72);
        assertThat(hoursFor(" 1 ")).isEqualTo(1);
        assertThat(hoursFor("720")).isEqualTo(720);
    }

    @Test
    void fallsBackToTheEnvironmentValueOtherwise() {
        assertThat(hoursFor(null)).isEqualTo(48);
        assertThat(hoursFor("0")).isEqualTo(48);
        assertThat(hoursFor("721")).isEqualTo(48);
        assertThat(hoursFor("two days")).isEqualTo(48);
    }

    private String videoFor(String stored) {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.query(anyString(), any(ResultSetExtractor.class), eq(BillingSettings.HELP_VIDEO_URL))).thenReturn(stored);
        return new BillingSettings(jdbc, new BillingProperties()).helpVideoId();
    }

    @Test
    void helpVideoIsNullUnlessTheSettingIsAYouTubeLink() {
        assertThat(videoFor("https://youtu.be/M7lc1UVf-VE")).isEqualTo("M7lc1UVf-VE");
        assertThat(videoFor("")).isNull();
        assertThat(videoFor(null)).isNull();
        assertThat(videoFor("https://example.com/video")).isNull();
    }
}
