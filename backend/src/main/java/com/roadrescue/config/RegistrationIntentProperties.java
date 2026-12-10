package com.roadrescue.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.security.registration-intent")
public record RegistrationIntentProperties(String secret, Duration ttl) {

    public RegistrationIntentProperties {
        if (ttl == null || ttl.isNegative() || ttl.isZero()) {
            ttl = Duration.ofMinutes(30);
        }
    }
}
