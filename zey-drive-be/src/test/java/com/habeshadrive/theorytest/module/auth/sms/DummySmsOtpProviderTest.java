package com.habeshadrive.theorytest.module.auth.sms;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("DummySmsOtpProvider")
class DummySmsOtpProviderTest {

    private DummySmsOtpProvider provider;
    private ListAppender<ILoggingEvent> listAppender;
    private Logger logger;

    @BeforeEach
    void setUp() {
        provider = new DummySmsOtpProvider();
        logger = (Logger) LoggerFactory.getLogger(DummySmsOtpProvider.class);
        listAppender = new ListAppender<>();
        listAppender.start();
        logger.addAppender(listAppender);
        logger.setLevel(Level.ALL);
    }

    @AfterEach
    void tearDown() {
        logger.detachAppender(listAppender);
        listAppender.stop();
    }

    private String getLogs() {
        return listAppender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .reduce("", (a, b) -> a + b + "\n");
    }

    @Test
    @DisplayName("should log safe delivery metadata without exposing OTP in production mode")
    void shouldNotExposeOtpInProduction() {
        ReflectionTestUtils.setField(provider, "exposeOtpInDev", false);

        provider.sendOtp("251912345678", "888777");

        String logs = getLogs();
        assertThat(logs).contains("251912345678");
        assertThat(logs).doesNotContain("888777");
    }

    @Test
    @DisplayName("should expose OTP in dev mode when enabled")
    void shouldExposeOtpInDevMode() {
        ReflectionTestUtils.setField(provider, "exposeOtpInDev", true);

        provider.sendOtp("251912345678", "654321");

        String logs = getLogs();
        assertThat(logs).contains("251912345678");
        assertThat(logs).contains("654321");
    }

    @Test
    @DisplayName("should log phone number and OTP length but not OTP value in production")
    void shouldLogSafeMetadataInProduction() {
        ReflectionTestUtils.setField(provider, "exposeOtpInDev", false);

        provider.sendOtp("251712345678", "999888");

        String logs = getLogs();
        assertThat(logs).contains("251712345678");
        assertThat(logs).contains("length=6");
        assertThat(logs).doesNotContain("999888");
    }
}
