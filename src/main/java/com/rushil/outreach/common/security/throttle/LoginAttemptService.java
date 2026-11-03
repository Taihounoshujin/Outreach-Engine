package com.rushil.outreach.common.security.throttle;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@EnableConfigurationProperties(LoginThrottleProperties.class)
public class LoginAttemptService {

    private final LoginThrottleProperties properties;
    private final Clock clock;

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();

    @Autowired
    public LoginAttemptService(LoginThrottleProperties properties) {
        this(properties, Clock.systemUTC());
    }

    LoginAttemptService(LoginThrottleProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public void checkAllowed(String email, String clientIp) {
        Instant now = clock.instant();
        Duration accountWait = waitTime(accountKey(email), properties.maxFailuresPerAccount(), now);
        Duration ipWait = waitTime(ipKey(clientIp), properties.maxFailuresPerIp(), now);

        Duration wait = accountWait.compareTo(ipWait) >= 0 ? accountWait : ipWait;
        if (!wait.isZero()) {
            throw new TooManyLoginAttemptsException(wait);
        }
    }

    public void recordFailure(String email, String clientIp) {
        Instant now = clock.instant();
        append(accountKey(email), now);
        append(ipKey(clientIp), now);
    }

    public void recordSuccess(String email) {
        failures.remove(accountKey(email));
    }

    @Scheduled(fixedDelayString = "PT5M")
    public void evictExpired() {
        Instant cutoff = clock.instant().minus(properties.window());
        failures.entrySet().removeIf(entry -> {
            synchronized (entry.getValue()) {
                prune(entry.getValue(), cutoff);
                return entry.getValue().isEmpty();
            }
        });
    }

    private Duration waitTime(String key, int limit, Instant now) {
        Deque<Instant> timestamps = failures.get(key);
        if (timestamps == null) {
            return Duration.ZERO;
        }
        synchronized (timestamps) {
            prune(timestamps, now.minus(properties.window()));
            if (timestamps.size() < limit) {
                return Duration.ZERO;
            }
            Instant unblockedAt = timestamps.peekFirst().plus(properties.window());
            return Duration.between(now, unblockedAt);
        }
    }

    private void append(String key, Instant now) {
        Deque<Instant> timestamps = failures.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            prune(timestamps, now.minus(properties.window()));
            timestamps.addLast(now);
        }
    }

    private static void prune(Deque<Instant> timestamps, Instant cutoff) {
        while (!timestamps.isEmpty() && !timestamps.peekFirst().isAfter(cutoff)) {
            timestamps.pollFirst();
        }
    }

    private static String accountKey(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        return "account:" + normalized;
    }

    private static String ipKey(String clientIp) {
        return "ip:" + (clientIp == null ? "unknown" : clientIp);
    }
}