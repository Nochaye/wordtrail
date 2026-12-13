package com.wordtrail.aop;

import jakarta.servlet.http.HttpServletRequest;
import org.apache.commons.lang3.StringUtils;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Map;

@Aspect
@Component
public class OperLogAspect {

    private static final Logger log = LoggerFactory.getLogger(OperLogAspect.class);
    private final JdbcTemplate jdbcTemplate;

    public OperLogAspect(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Around("@annotation(operLog)")
    public Object around(ProceedingJoinPoint joinPoint, OperLog operLog) throws Throwable {
        long startNs = System.nanoTime();
        try {
            return joinPoint.proceed();
        } finally {
            long costMs = Math.max(0L, (System.nanoTime() - startNs) / 1_000_000L);
            recordLogSafely(joinPoint, operLog, costMs);
        }
    }

    private void recordLogSafely(ProceedingJoinPoint joinPoint, OperLog operLog, long costMs) {
        try {
            String method = joinPoint.getSignature().getDeclaringType().getSimpleName()
                    + "." + joinPoint.getSignature().getName();
            String ip = "127.0.0.1";
            String username = resolveUsername(joinPoint.getArgs());

            ServletRequestAttributes attrs =
                    (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                HttpServletRequest req = attrs.getRequest();
                String forwarded = req.getHeader("X-Forwarded-For");
                ip = StringUtils.isNotBlank(forwarded)
                        ? forwarded.split(",")[0].trim()
                        : StringUtils.defaultIfBlank(req.getRemoteAddr(), "127.0.0.1");
                if ("guest".equals(username) && StringUtils.isNotBlank(req.getParameter("username"))) {
                    username = req.getParameter("username").trim();
                }
            }

            jdbcTemplate.update(
                    "INSERT INTO sys_oper_log (module, action, method, ip, username, cost_ms) VALUES (?, ?, ?, ?, ?, ?)",
                    operLog.module(),
                    operLog.action(),
                    StringUtils.abbreviate(method, 120),
                    StringUtils.abbreviate(ip, 60),
                    StringUtils.abbreviate(username, 60),
                    costMs);
        } catch (Exception e) {
            log.debug("Failed to persist sys_oper_log: {}", e.getMessage());
        }
    }

    private String resolveUsername(Object[] args) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && auth.getPrincipal() instanceof String principal
                && !"anonymousUser".equals(principal)
                && StringUtils.isNotBlank(principal)) {
            return principal;
        }
        if (args != null) {
            for (Object arg : args) {
                if (arg instanceof Map<?, ?> map) {
                    Object u = map.get("username");
                    if (u == null) {
                        u = map.get("name");
                    }
                    if (u != null && StringUtils.isNotBlank(String.valueOf(u))) {
                        return String.valueOf(u).trim();
                    }
                }
            }
        }
        return "guest";
    }
}
