package com.habeshadrive.theorytest.common.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

/**
 * Serves {@code <storage.local.dir>/media/**} read-only at {@code /media/**} (local provider).
 * Media files are pictures only: a strict Content-Security-Policy stops any script inside an uploaded SVG from
 * running when the file is opened directly. Pictures shown with {@code <img>} are not affected.
 */
@Configuration
@RequiredArgsConstructor
public class StorageWebConfig implements WebMvcConfigurer {

    private final StorageProperties properties;

    static final String MEDIA_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                response.setHeader("Content-Security-Policy", MEDIA_CSP);
                return true;
            }
        }).addPathPatterns("/media/**");
    }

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
