package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.StudySyncService;
import com.wordtrail.security.StudyUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
    public Map<String, Object> getState(@AuthenticationPrincipal StudyUser user,
                                         @RequestParam Map<String, String> params) {
        user.checkOwner(params);
        return studySyncService.getSyncState(user);
    }

    @PostMapping("/round")
    public Map<String, Object> begin(@AuthenticationPrincipal StudyUser user,
                                     @RequestParam Map<String, String> params,
                                     @RequestBody Map<String, Object> body) {
        user.checkOwner(params);
        user.checkOwner(body);
        return studySyncService.begin(user, body);
    }

    @PostMapping("/state")
    @OperLog(module = "多端同步模块", action = "同步星星与卡片图鉴")
    public Map<String, Object> saveState(@AuthenticationPrincipal StudyUser user,
                                         @RequestParam Map<String, String> params,
                                         @RequestBody Map<String, Object> body) {
        user.checkOwner(params);
        user.checkOwner(body);
        return studySyncService.apply(user, body);
    }
}
