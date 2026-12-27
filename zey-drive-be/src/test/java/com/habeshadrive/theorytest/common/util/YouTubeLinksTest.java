package com.habeshadrive.theorytest.common.util;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class YouTubeLinksTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "https://www.youtube.com/watch?v=M7lc1UVf-VE",
            "https://www.youtube.com/watch?v=M7lc1UVf-VE&t=30s",
            "https://m.youtube.com/watch?app=desktop&v=M7lc1UVf-VE",
            "https://youtu.be/M7lc1UVf-VE?si=abcDEF123",
            "youtu.be/M7lc1UVf-VE",
            "https://youtube.com/shorts/M7lc1UVf-VE?feature=share",
            "https://www.youtube.com/live/M7lc1UVf-VE",
            "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE",
            "  https://youtu.be/M7lc1UVf-VE  "})
    void readsTheIdFromEveryLinkForm(String link) {
        assertThat(YouTubeLinks.videoId(link)).contains("M7lc1UVf-VE");
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {
            "M7lc1UVf-VE",
            "https://www.youtube.com/@zeydrive",
            "https://www.youtube.com/playlist?list=PL1234567890A",
            "https://youtu.be/tooShort",
            "https://youtu.be/M7lc1UVf-VEtooLong",
            "https://example.com/watch?v=M7lc1UVf-VE",
            "https://youtube.com.example.com/watch?v=M7lc1UVf-VE",
            "https://youtu.be/M7lc1UVf-VE\"><script>"})
    void refusesAnythingElse(String link) {
        assertThat(YouTubeLinks.videoId(link)).isEmpty();
    }
}
