package com.rushil.outreach.common.security.throttle;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties(prefix = "outreach.security.login")
public record LoginThrottleProperties (
        @DefaultValue("5") int maxFailuresPerAccount,
        @DefaultValue("20") int maxFailuresPerIp,
        @DefaultValue("15m")Duration window) {

}
