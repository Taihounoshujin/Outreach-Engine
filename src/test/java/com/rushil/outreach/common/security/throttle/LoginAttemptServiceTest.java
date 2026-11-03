package com.rushil.outreach.common.security.throttle;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginAttemptServiceTest {

    private static final String EMAIL = "victim@example.com";
    private static final String IP = "203.0.113.7";

    private MutableClock clock;
    private LoginAttemptService service;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-10-29T12:00:00Z"));
        service = new LoginAttemptService(
                new LoginThrottleProperties(5, 20, Duration.ofMinutes(15)), clock);
    }

    @Test
    void allowsUpToTheLimitThenBlocks() {
        for (int i = 0; i < 4; i++) {
            service.recordFailure(EMAIL, IP);
        }
        assertThatCode(() -> service.checkAllowed(EMAIL, IP)).doesNotThrowAnyException();

        service.recordFailure(EMAIL, IP); // 5th failure
        assertThatThrownBy(() -> service.checkAllowed(EMAIL, IP))
                .isInstanceOf(TooManyLoginAttemptsException.class);
    }

    @Test
    void blockLiftsWhenTheWindowPasses() {
        for (int i = 0; i < 5; i++) {
            service.recordFailure(EMAIL, IP);
        }
        clock.advance(Duration.ofMinutes(15).plusSeconds(1));

        assertThatCode(() -> service.checkAllowed(EMAIL, IP)).doesNotThrowAnyException();
    }

    @Test
    void reportsTimeUntilUnblocked() {
        for (int i = 0; i < 5; i++) {
            service.recordFailure(EMAIL, IP);
        }
        clock.advance(Duration.ofMinutes(10));

        assertThatThrownBy(() -> service.checkAllowed(EMAIL, IP))
                .isInstanceOfSatisfying(TooManyLoginAttemptsException.class,
                        e -> assertThat(e.getRetryAfter()).isEqualTo(Duration.ofMinutes(5)));
    }

    @Test
    void successClearsTheAccountCounter() {
        for (int i = 0; i < 4; i++) {
            service.recordFailure(EMAIL, IP);
        }
        service.recordSuccess(EMAIL);
        service.recordFailure(EMAIL, IP);

        assertThatCode(() -> service.checkAllowed(EMAIL, IP)).doesNotThrowAnyException();
    }

    @Test
    void emailIsCaseInsensitive() {
        for (int i = 0; i < 5; i++) {
            service.recordFailure(i % 2 == 0 ? "Victim@Example.com" : " victim@example.com ", "10.0.0." + i);
        }
        assertThatThrownBy(() -> service.checkAllowed(EMAIL, "198.51.100.1"))
                .isInstanceOf(TooManyLoginAttemptsException.class);
    }

    @Test
    void ipLimitCatchesPasswordSprayingAcrossAccounts() {
        // One failure each against 20 different accounts: no single account is
        // anywhere near its limit, but the IP is.
        for (int i = 0; i < 20; i++) {
            service.recordFailure("user" + i + "@example.com", IP);
        }
        assertThatThrownBy(() -> service.checkAllowed("fresh@example.com", IP))
                .isInstanceOf(TooManyLoginAttemptsException.class);
        assertThatCode(() -> service.checkAllowed("fresh@example.com", "198.51.100.1"))
                .doesNotThrowAnyException();
    }

    @Test
    void evictionRemovesExpiredEntries() {
        service.recordFailure(EMAIL, IP);
        clock.advance(Duration.ofMinutes(16));
        service.evictExpired();

        // Five fresh failures are needed again, proving the old one is gone.
        for (int i = 0; i < 4; i++) {
            service.recordFailure(EMAIL, IP);
        }
        assertThatCode(() -> service.checkAllowed(EMAIL, IP)).doesNotThrowAnyException();
    }

    static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant start) {
            this.now = start;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}