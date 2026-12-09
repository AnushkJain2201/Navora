package com.navora.backend.rateLimit; // <-- change to match your project's package

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * A small in-memory "fixed window" rate limiter.
 *
 * Idea: for each key (for example "ai-min:alice") we remember when the current
 * window started and how many requests were made inside it. Once the count
 * reaches the limit, further requests are refused until the window ends.
 *
 * Limits live in application.properties so they can be tuned without code changes.
 * Counters live in memory, which is right for a single backend container.
 * (With several backend containers you would move the counters to Redis.)
 */
@Component
public class RateLimiter {

    private static final class Window {
        final long start;
        final long lengthMillis;
        final int count;

        Window(long start, long lengthMillis, int count) {
            this.start = start;
            this.lengthMillis = lengthMillis;
            this.count = count;
        }
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final AtomicLong calls = new AtomicLong();

    private final boolean enabled;
    private final int aiPerMinute;
    private final int aiPerDay;
    private final int authPerMinute;

    public RateLimiter(
            @Value("${app.rate-limit.enabled:true}") boolean enabled,
            @Value("${app.rate-limit.ai-per-minute:8}") int aiPerMinute,
            @Value("${app.rate-limit.ai-per-day:100}") int aiPerDay,
            @Value("${app.rate-limit.auth-per-minute:10}") int authPerMinute) {
        this.enabled = enabled;
        this.aiPerMinute = aiPerMinute;
        this.aiPerDay = aiPerDay;
        this.authPerMinute = authPerMinute;
    }

    public boolean isEnabled() {
        return enabled;
    }

    /** Checks the AI limits for one user. Returns 0 if allowed, otherwise seconds to wait. */
    public long checkAi(String identity) {
        long wait = tryAcquire("ai-min:" + identity, aiPerMinute, 60_000L);
        if (wait > 0) {
            return wait;
        }
        return tryAcquire("ai-day:" + identity, aiPerDay, 86_400_000L);
    }

    /** Checks the login/register limit for one IP address. Returns 0 if allowed, otherwise seconds to wait. */
    public long checkAuth(String ip) {
        return tryAcquire("auth-min:" + ip, authPerMinute, 60_000L);
    }

    /** Returns 0 if the request is allowed, otherwise the number of seconds until the window resets. */
    long tryAcquire(String key, int limit, long windowMillis) {
        long now = System.currentTimeMillis();
        long[] retryAfterMillis = {0};

        windows.compute(key, (k, w) -> {
            if (w == null || now - w.start >= w.lengthMillis) {
                return new Window(now, windowMillis, 1);
            }
            if (w.count >= limit) {
                retryAfterMillis[0] = w.start + w.lengthMillis - now;
                return w; // refused: do not count it
            }
            return new Window(w.start, w.lengthMillis, w.count + 1);
        });

        // Every 1000 calls, throw away expired windows so memory cannot grow forever.
        if (calls.incrementAndGet() % 1000 == 0) {
            windows.values().removeIf(w -> now - w.start >= w.lengthMillis);
        }

        return retryAfterMillis[0] > 0 ? Math.max(1, (retryAfterMillis[0] + 999) / 1000) : 0;
    }
}