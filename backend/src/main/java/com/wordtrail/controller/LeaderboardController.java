package com.wordtrail.controller;

import com.wordtrail.security.StudyUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.wordtrail.aop.OperLog;
import com.wordtrail.aop.RateLimit;
import com.wordtrail.service.LeaderboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {

    private final LeaderboardService leaderboardService;

    public LeaderboardController(LeaderboardService leaderboardService) {
        this.leaderboardService = leaderboardService;
    }

    @GetMapping
    public Map<String, Object> getLeaderboard(
            @RequestParam(value = "platform", required = false) String platform) {
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("entries", leaderboardService.listEntries(platform));
        return resp;
    }

    @PostMapping
    @RateLimit(seconds = 2, maxRequests = 10)
    @OperLog(module = "排行榜模块", action = "提交闯关成绩")
    public Map<String, Object> submitScore(@AuthenticationPrincipal StudyUser user,
                                           @RequestParam Map<String, String> params,
                                           @RequestBody Map<String, Object> body) {
        user.checkOwner(params);
        user.checkOwner(body);
        return leaderboardService.submitEntry(user, body);
    }
}
