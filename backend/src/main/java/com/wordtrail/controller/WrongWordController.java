package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.WrongWordService;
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
@RequestMapping("/api/wrong-words")
public class WrongWordController {

    private final WrongWordService wrongWordService;

    public WrongWordController(WrongWordService wrongWordService) {
        this.wrongWordService = wrongWordService;
    }

    @GetMapping
    public Map<String, Object> listWrongWords(@AuthenticationPrincipal StudyUser user,
                                              @RequestParam Map<String, String> params) {
        user.checkOwner(params);
        return wrongWordService.snapshot(user);
    }

    @PostMapping("/batch")
    @OperLog(module = "智能错题本", action = "批量记录易错单词")
    public Map<String, Object> recordBatch(@AuthenticationPrincipal StudyUser user,
                                           @RequestParam Map<String, String> params,
                                           @RequestBody Map<String, Object> body) {
        user.checkOwner(params);
        user.checkOwner(body);
        return wrongWordService.recordBatch(user, body);
    }

    @PostMapping("/master")
    @OperLog(module = "智能错题本", action = "标记错词已掌握")
    public Map<String, Object> markMastered(@AuthenticationPrincipal StudyUser user,
                                            @RequestParam Map<String, String> params,
                                            @RequestBody Map<String, Object> body) {
        user.checkOwner(params);
        user.checkOwner(body);
        return wrongWordService.markMastered(user, body);
    }
}
