package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.security.StudyUser;
import com.wordtrail.service.CustomWordService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/custom-words")
public class CustomWordController {
    private final CustomWordService words;

    public CustomWordController(CustomWordService words) {
        this.words = words;
    }

    @GetMapping
    public Map<String, List<CustomWordService.Word>> listCustomWords() {
        return Map.of("items", words.list());
    }

    @PostMapping
    @OperLog(module = "教研词库模块", action = "新增自定义拓展词汇")
    public Map<String, List<CustomWordService.Word>> addCustomWord(@AuthenticationPrincipal StudyUser user,
                                                                   @RequestBody Map<String, Object> body) {
        return Map.of("items", words.add(user, body));
    }
}
