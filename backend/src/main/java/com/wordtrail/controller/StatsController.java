package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.LeaderboardService;
import com.wordtrail.service.StatsOverviewService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final StatsOverviewService statsOverviewService;
    private final LeaderboardService leaderboardService;

    public StatsController(
            StatsOverviewService statsOverviewService,
            LeaderboardService leaderboardService) {
        this.statsOverviewService = statsOverviewService;
        this.leaderboardService = leaderboardService;
    }

    @GetMapping("/overview")
    public Map<String, Object> getOverview() {
        return Map.of("topWrongWords", statsOverviewService.topWrongWords());
    }

    @GetMapping("/admin")
    public Map<String, Object> adminOverview() {
        return statsOverviewService.getOverview();
    }

    @GetMapping("/export")
    @OperLog(module = "教研统计模块", action = "导出排行榜CSV报表")
    public ResponseEntity<byte[]> exportLeaderboardCsv() {
        String csvWithBom = leaderboardService.exportCsv();
        byte[] bytes = csvWithBom.getBytes(StandardCharsets.UTF_8);
        MediaType csvUtf8 = new MediaType("text", "csv", StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"wordtrail_cloud_top100.csv\"")
                .contentType(csvUtf8)
                .body(bytes);
    }
}
