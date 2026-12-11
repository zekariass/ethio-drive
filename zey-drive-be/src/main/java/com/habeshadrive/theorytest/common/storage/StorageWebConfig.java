package com.habeshadrive.theorytest.common.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

/** Serves {@code <storage.local.dir>/media/**} read-only at {@code /media/**} (local provider). */
@Configuration
@RequiredArgsConstructor
public class StorageWebConfig implements WebMvcConfigurer {

    private final StorageProperties properties;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        if (!"local".equalsIgnoreCase(properties.getProvider())) {
            return;
        }
        Path media = Path.of(properties.getLocal().getDir()).toAbsolutePath().normalize().resolve("media");
        registry.addResourceHandler("/media/**")
                .addResourceLocations(media.toUri().toString())
                .setCacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic());
    }
}
