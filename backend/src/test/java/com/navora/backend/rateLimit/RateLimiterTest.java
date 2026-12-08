package com.navora.backend.rateLimit; // <-- change to match your project's package

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class RateLimiterTest {

    private final RateLimiter limiter = new RateLimiter(true, 3, 100, 10);

    @Test
    void allowsRequestsUpToTheLimitThenRefuses() {
        assertEquals(0, limiter.checkAi("user:alice"));
        assertEquals(0, limiter.checkAi("user:alice"));
        assertEquals(0, limiter.checkAi("user:alice"));
        assertTrue(limiter.checkAi("user:alice") > 0, "4th request in a minute should be refused");
    }

    @Test
    void eachUserHasTheirOwnLimit() {
        for (int i = 0; i < 3; i++) {
            limiter.checkAi("user:alice");
        }
        assertTrue(limiter.checkAi("user:alice") > 0);
        assertEquals(0, limiter.checkAi("user:bob"), "bob must not be affected by alice");
    }

    @Test
    void windowResetsAfterItExpires() throws InterruptedException {
        assertEquals(0, limiter.tryAcquire("k", 1, 50));
        assertTrue(limiter.tryAcquire("k", 1, 50) > 0);
        Thread.sleep(80);
        assertEquals(0, limiter.tryAcquire("k", 1, 50));
    }
}