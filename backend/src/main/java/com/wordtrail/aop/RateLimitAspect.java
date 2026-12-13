package com.wordtrail.aop;

import com.wordtrail.common.RateLimitException;
import jakarta.servlet.http.HttpServletRequest;
import org.apache.commons.lang3.StringUtils;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Aspect
@Component
public class RateLimitAspect {

    private final ConcurrentHashMap<String, Deque<Long>> windows = new ConcurrentHashMap<>();

    @Before("@annotation(rateLimit)")
    public void checkRateLimit(JoinPoint joinPoint, RateLimit rateLimit) {
        String ip = "127.0.0.1";
        ServletRequestAttributes attrs =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attrs != null) {
            HttpServletRequest request = attrs.getRequest();
            String forwarded = request.getHeader("X-Forwarded-For");
            ip = StringUtils.isNotBlank(forwarded)
                    ? forwarded.split(",")[0].trim()
                    : StringUtils.defaultIfBlank(request.getRemoteAddr(), "127.0.0.1");
        }
        String key = ip + ":" + joinPoint.getSignature().toShortString();
        long now = System.currentTimeMillis();
        long windowMs = Math.max(1, rateLimit.seconds()) * 1000L;

        Deque<Long> timestamps = windows.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && now - timestamps.peekFirst() > windowMs) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= rateLimit.maxRequests()) {
                throw new RateLimitException("提交太快啦，请休息一下再试哦！");
            }
            timestamps.addLast(now);
        }
    }
}
