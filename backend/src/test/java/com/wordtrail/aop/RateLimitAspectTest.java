package com.wordtrail.aop;

import com.wordtrail.common.RateLimitException;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.*;

class RateLimitAspectTest {
    @Test
    void idleKeysExpireEvenWithoutRevisitingThemAndLiveKeysKeepTheirQuota() {
        var now = new AtomicLong();
        var limiter = new RateLimitAspect(2, now::get);
        limiter.acquire("a", 2, 1);
        limiter.acquire("b", 3, 1);
        assertThatThrownBy(() -> limiter.acquire("c", 1, 1)).isInstanceOf(RateLimitException.class);
        now.set(2_000_000_000L);
        limiter.expireIdle();
        limiter.acquire("c", 1, 1);
        assertThatThrownBy(() -> limiter.acquire("b", 3, 1)).isInstanceOf(RateLimitException.class);
        now.set(3_000_000_000L);
        limiter.acquire("b", 3, 1);
        limiter.expireIdle();
        limiter.acquire("d", 1, 1);
    }

    @Test
    void concurrentAdmissionIsAtomic() {
        var limiter = new RateLimitAspect(1, () -> 1L);
        long admitted = IntStream.range(0, 100).parallel().filter(i -> {
            try { limiter.acquire("same", 2, 10); return true; }
            catch (RateLimitException ex) { return false; }
        }).count();
        assertThat(admitted).isEqualTo(10);
    }
}
