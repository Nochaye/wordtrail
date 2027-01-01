package com.wordtrail.aop;

import com.wordtrail.common.RateLimitException;
import com.wordtrail.security.StudyUser;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;

@Aspect
@Component
public class RateLimitAspect {
    private record Window(long duration, ArrayDeque<Long> times) {
        boolean idle(long now) { return now - times.getLast() >= duration; }
    }

    private final Map<String, Window> windows = new HashMap<>();
    private final int capacity;
    private final LongSupplier clock;

    public RateLimitAspect() {
        this(4096, System::nanoTime);
    }

    RateLimitAspect(int capacity, LongSupplier clock) {
        this.capacity = capacity;
        this.clock = clock;
    }

    @Before("@annotation(rateLimit)")
    public void checkRateLimit(JoinPoint joinPoint, RateLimit rateLimit) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        String source = "anonymous";
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof StudyUser user) {
            source = "user:" + user.id();
        } else if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            source = "ip:" + attrs.getRequest().getRemoteAddr();
        }
        acquire(source + ":" + joinPoint.getSignature().toLongString(), rateLimit.seconds(), rateLimit.maxRequests());
    }

    // Sweep and admission share one lock. Never evict an active quota to admit a new key.
    synchronized void acquire(String key, int seconds, int max) {
        if (max < 1) throw limited();
        long now = clock.getAsLong();
        Window window = windows.get(key);
        if (window == null) {
            if (windows.size() >= capacity) throw limited();
            window = new Window(TimeUnit.SECONDS.toNanos(Math.max(1, seconds)), new ArrayDeque<>());
            windows.put(key, window);
        }
        var times = window.times();
        while (!times.isEmpty() && now - times.getFirst() >= window.duration()) times.removeFirst();
        if (times.size() >= max) throw limited();
        times.addLast(now);
    }

    @Scheduled(fixedDelay = 1000)
    public synchronized void expireIdle() {
        long now = clock.getAsLong();
        windows.values().removeIf(window -> window.idle(now));
    }

    private static RateLimitException limited() {
        return new RateLimitException("提交太快啦，请休息一下再试哦！");
    }
}
