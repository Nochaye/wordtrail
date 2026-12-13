package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.WrongWordService;
import org.apache.commons.lang3.StringUtils;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/wrong-words")
public class WrongWordController {

    private final WrongWordService wrongWordService;

    public WrongWordController(WrongWordService wrongWordService) {
        this.wrongWordService = wrongWordService;
    }

    @GetMapping
    public Map<String, Object> listWrongWords(
            @RequestParam(value = "username", required = false) String username) {
        String resolved = resolveUser(username);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("username", resolved);
        resp.put("items", wrongWordService.listWrongWords(resolved));
        return resp;
    }

    @PostMapping("/batch")
    @OperLog(module = "智能错题本", action = "批量记录易错单词")
    public Map<String, Object> recordBatch(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String bodyUser = safeBody.get("username") != null ? String.valueOf(safeBody.get("username")) : null;
        return wrongWordService.recordBatch(resolveUser(bodyUser), safeBody);
    }

    @PostMapping("/master")
    @OperLog(module = "智能错题本", action = "标记错词已掌握")
    public Map<String, Object> markMastered(@RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> safeBody = body != null ? body : Map.of();
        String bodyUser = safeBody.get("username") != null ? String.valueOf(safeBody.get("username")) : null;
        return wrongWordService.markMastered(resolveUser(bodyUser), safeBody);
    }

    private String resolveUser(String explicitUser) {
        if (StringUtils.isNotBlank(explicitUser)) {
            return explicitUser.trim();
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && auth.getPrincipal() instanceof String p
                && !"anonymousUser".equals(p)
                && StringUtils.isNotBlank(p)) {
            return p.trim();
        }
        return "xiaoman";
    }
}
