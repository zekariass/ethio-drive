package com.habeshadrive.theorytest.common.storage;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** {@code storage.*} settings. */
@Component
@ConfigurationProperties(prefix = "storage")
@Getter
@Setter
public class StorageProperties {

    /** local | r2 */
    private String provider = "local";

    /** Public base URL of the bucket/CDN for r2 (e.g. https://cdn.zeydrive.com). Empty = serve through the API. */
    private String publicBaseUrl = "";

    private Local local = new Local();

    @Getter
    @Setter
    public static class Local {
        /** Directory for the local provider. media/** under it is served read-only at /media/**. */
        private String dir = "./storage";
    }
}
