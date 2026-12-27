package com.habeshadrive.theorytest.common.util;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Reads the video id out of the YouTube links people paste (watch page, share link, Shorts, live, embed). */
public final class YouTubeLinks {

    private static final Pattern LINK = Pattern.compile(
            "^(?:https?://)?(?:"
                    + "youtu\\.be/"
                    + "|(?:(?:www|m)\\.)?youtube(?:-nocookie)?\\.com/(?:watch\\?(?:[^#\\s]*&)?v=|shorts/|live/|embed/)"
                    + ")([A-Za-z0-9_-]{11})(?:[?&#/]\\S*)?$",
            Pattern.CASE_INSENSITIVE);

    private YouTubeLinks() { }

    /** The 11-character video id, or empty when the text is not a link to one YouTube video. */
    public static Optional<String> videoId(String link) {
        if (link == null) return Optional.empty();
        Matcher m = LINK.matcher(link.trim());
        return m.matches() ? Optional.of(m.group(1)) : Optional.empty();
    }
}
