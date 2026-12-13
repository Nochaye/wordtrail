package com.wordtrail.service;

import org.apache.commons.lang3.StringUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class LeaderboardService {

    private final JdbcTemplate jdbcTemplate;
    private final RedisLeaderboardCacheService cacheService;

    public LeaderboardService(JdbcTemplate jdbcTemplate, RedisLeaderboardCacheService cacheService) {
        this.jdbcTemplate = jdbcTemplate;
        this.cacheService = cacheService;
    }

    public List<Map<String, Object>> listEntries(String platform) {
        String sql = "SELECT entry_code, name, avatar, unit_label, full_context, difficulty, " +
                "platform, score, max_score, created_at FROM game_leaderboard ";
        List<Map<String, Object>> rows;
        if (StringUtils.isNotBlank(platform) && !"ALL".equalsIgnoreCase(platform)) {
            rows = jdbcTemplate.query(
                    sql + "WHERE UPPER(platform) = ? ORDER BY score DESC, created_at DESC LIMIT 100",
                    (rs, i) -> mapRow(rs.getString("entry_code"), rs.getString("name"),
                            rs.getString("avatar"), rs.getString("unit_label"),
                            rs.getString("full_context"), rs.getString("difficulty"),
                            rs.getString("platform"), rs.getInt("score"),
                            rs.getInt("max_score"), rs.getTimestamp("created_at")),
                    platform.trim().toUpperCase());
        } else {
            rows = jdbcTemplate.query(
                    sql + "ORDER BY score DESC, created_at DESC LIMIT 100",
                    (rs, i) -> mapRow(rs.getString("entry_code"), rs.getString("name"),
                            rs.getString("avatar"), rs.getString("unit_label"),
                            rs.getString("full_context"), rs.getString("difficulty"),
                            rs.getString("platform"), rs.getInt("score"),
                            rs.getInt("max_score"), rs.getTimestamp("created_at")));
            rows.forEach(cacheService::cacheEntry);
        }
        return rows;
    }

    public Map<String, Object> submitEntry(Map<String, Object> body) {
        String entryCode = "lb_" + System.currentTimeMillis() + "_"
                + UUID.randomUUID().toString().substring(0, 4);
        String name = StringUtils.defaultIfBlank(asStr(body.get("name")), "勇敢小探险家");
        String avatar = StringUtils.defaultIfBlank(asStr(body.get("avatar")), "🦊");
        String unitLabel = StringUtils.defaultIfBlank(asStr(body.get("unitLabel")), "Unit 1 School");
        String fullContext = StringUtils.defaultIfBlank(asStr(body.get("fullContext")),
                "一年级上册(新起点) · " + unitLabel);
        String difficulty = StringUtils.defaultIfBlank(asStr(body.get("difficulty")), "easy");
        String platform = normalizePlatform(asStr(body.get("platform")));
        int score = Math.max(0, asInt(body.get("score"), 0));
        int maxScore = Math.max(1, asInt(body.get("maxScore"), Math.max(100, score)));
        Timestamp now = Timestamp.from(Instant.now());

        jdbcTemplate.update(
                "INSERT INTO game_leaderboard (entry_code, name, avatar, unit_label, full_context, " +
                "difficulty, platform, score, max_score, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                entryCode, StringUtils.abbreviate(name, 60), StringUtils.abbreviate(avatar, 16),
                StringUtils.abbreviate(unitLabel, 120), StringUtils.abbreviate(fullContext, 250),
                StringUtils.abbreviate(difficulty, 30), platform, score, maxScore, now);

        Map<String, Object> entry = mapRow(entryCode, name, avatar, unitLabel, fullContext,
                difficulty, platform, score, maxScore, now);
        cacheService.cacheEntry(entry);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("entry", entry);
        resp.put("entries", listEntries(null));
        return resp;
    }

    public String exportCsv() {
        List<Map<String, Object>> list = listEntries(null);
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("排名,记录编码,小探险家,头像,闯关单元,教材与单元详情,难度,来源终端,得分,满分,上榜时间\r\n");
        int rank = 1;
        for (Map<String, Object> row : list) {
            sb.append(rank++).append(',')
              .append(csvSafe(row.get("id"))).append(',')
              .append(csvSafe(row.get("name"))).append(',')
              .append(csvSafe(row.get("avatar"))).append(',')
              .append(csvSafe(row.get("unitLabel"))).append(',')
              .append(csvSafe(row.get("fullContext"))).append(',')
              .append(csvSafe(row.get("difficulty"))).append(',')
              .append(csvSafe(row.get("platform"))).append(',')
              .append(row.get("score")).append(',')
              .append(row.get("maxScore")).append(',')
              .append(csvSafe(row.get("createdAt"))).append("\r\n");
        }
        return sb.toString();
    }

    private Map<String, Object> mapRow(String id, String name, String avatar, String unitLabel,
            String fullContext, String difficulty, String platform, int score, int maxScore, Timestamp ts) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("name", name);
        m.put("avatar", avatar);
        m.put("unitLabel", unitLabel);
        m.put("fullContext", fullContext);
        m.put("difficulty", difficulty);
        m.put("platform", platform);
        m.put("score", score);
        m.put("maxScore", maxScore);
        m.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
        return m;
    }

    private static String normalizePlatform(String p) {
        if (StringUtils.isBlank(p)) return "WEB";
        String up = p.trim().toUpperCase();
        if (up.contains("ANDROID") || up.contains("APP")) return "ANDROID";
        if (up.contains("MINI") || up.contains("WECHAT") || up.contains("WX")) return "MINIPROGRAM";
        return "WEB";
    }

    private static String asStr(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
    private static int asInt(Object o, int def) {
        if (o instanceof Number n) return n.intValue();
        try { return o == null ? def : Integer.parseInt(String.valueOf(o).trim()); }
        catch (Exception e) { return def; }
    }
    private static String csvSafe(Object o) {
        String s = o == null ? "" : String.valueOf(o).replace("\"", "\"\"");
        return "\"" + s + "\"";
    }
}
