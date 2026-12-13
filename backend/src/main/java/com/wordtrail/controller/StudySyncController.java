package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.StudySyncService;
import org.apache.commons.lang3.StringUtils;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/sync")
public class StudySyncController {

    private final StudySyncService studySyncService;

    public StudySyncController(StudySyncService studySyncService) {
        this.studySyncService = studySyncService;
    }

    @GetMapping("/state")
    public Map<String, Object> getState(
            @RequestParam(value = "username", required = false) String username) {
        String resolved = resolveUsername(jwtUsername(), username);
        return studySyncService.getSyncState(resolved);
    }

    @PostMapping("/state")
    @OperLog(module = "多端同步模块", action = "同步星星与卡片图鉴")
    public Map<String, Object> saveState(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String bodyUser = safeBody.get("username") != null ? String.valueOf(safeBody.get("username")) : null;
        String resolved = resolveUsername(jwtUsername(), bodyUser);
        return studySyncService.upsertSyncState(resolved, safeBody);
    }

    private String jwtUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && auth.getPrincipal() instanceof String p
                && !"anonymousUser".equals(p)) {
            return p;
        }
        return null;
    }

    private String resolveUsername(String jwtUser, String fallbackParam) {
        if (StringUtils.isNotBlank(jwtUser)) return jwtUser.trim();
        if (StringUtils.isNotBlank(fallbackParam)) return fallbackParam.trim();
        return "xiaoman";
    }
}
