package com.wordtrail.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class StatsOverviewService {

    private final JdbcTemplate jdbcTemplate;
    private final RedisLeaderboardCacheService cacheService;
    private final WeeklyStudyMailService mailService;

    public StatsOverviewService(
            JdbcTemplate jdbcTemplate,
            RedisLeaderboardCacheService cacheService,
            WeeklyStudyMailService mailService) {
        this.jdbcTemplate = jdbcTemplate;
        this.cacheService = cacheService;
        this.mailService = mailService;
    }

    public Map<String, Object> getOverview() {
        long totalUsers = count("SELECT COUNT(*) FROM sys_user");
        long totalRankEntries = count("SELECT COUNT(*) FROM game_leaderboard WHERE verified=TRUE");
        long totalWrongWords = count("SELECT COUNT(*) FROM user_wrong_word");
        long totalCustomWords = count("SELECT COUNT(*) FROM edu_custom_word");

        Map<String, Long> platformStats = new LinkedHashMap<>();
        platformStats.put("WEB", 0L);
        platformStats.put("ANDROID", 0L);
        platformStats.put("MINIPROGRAM", 0L);

        jdbcTemplate.query(
                "SELECT UPPER(platform) AS plat, COUNT(*) AS cnt FROM game_leaderboard WHERE verified=TRUE GROUP BY UPPER(platform)",
                rs -> {
                    String plat = rs.getString("plat");
                    if (plat != null) {
                        platformStats.put(plat, rs.getLong("cnt"));
                    }
                });

        List<Map<String, Object>> recentLogs = jdbcTemplate.query(
                "SELECT id, module, action, method, ip, username, cost_ms, created_at " +
                "FROM sys_oper_log ORDER BY id DESC LIMIT 10",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("module", rs.getString("module"));
                    m.put("action", rs.getString("action"));
                    m.put("method", rs.getString("method"));
                    m.put("ip", rs.getString("ip"));
                    m.put("username", rs.getString("username"));
                    m.put("costMs", rs.getLong("cost_ms"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    m.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return m;
                });

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("serverStatus", "UP");
        overview.put("framework", "Spring Boot 3 + HikariCP + Security + AOP + Quartz");
        overview.put("totalUsers", totalUsers);
        overview.put("totalRankEntries", totalRankEntries);
        overview.put("totalWrongWords", totalWrongWords);
        overview.put("totalCustomWords", totalCustomWords);
        overview.put("platformStats", platformStats);
        overview.put("earlyGradeCoverage", "一年级~二年级新起点早教启蒙(12单元+) & 三四年级PEP全覆盖");
        overview.put("topWrongWords", topWrongWords());
        overview.put("recentLogs", recentLogs);
        overview.put("quartzStatus", "WeeklySummaryQuartzJob ACTIVE");
        overview.put("lastMailSummary", mailService.getLastSummaryDigest());
        overview.put("cacheMode", cacheService.isRedisEnabled() ? "REDIS_ZSET" : "CONCURRENT_SKIPLIST_CACHE");
        return overview;
    }

    public List<Map<String, Object>> topWrongWords() {
        return jdbcTemplate.query(
                "SELECT word, zh, book_name, SUM(wrong_count) AS total_wrong " +
                "FROM user_wrong_word GROUP BY word, zh, book_name " +
                "ORDER BY total_wrong DESC LIMIT 6",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("word", rs.getString("word"));
                    m.put("zh", rs.getString("zh"));
                    m.put("bookName", rs.getString("book_name"));
                    m.put("wrongCount", rs.getInt("total_wrong"));
                    return m;
                });
    }

    private long count(String sql) {
        Long val = jdbcTemplate.queryForObject(sql, Long.class);
        return val != null ? val : 0L;
    }
}
