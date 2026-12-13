package com.wordtrail.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.commons.codec.digest.DigestUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class StudySyncService {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public StudySyncService(JdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> getSyncState(String username) {
        String targetUser = StringUtils.defaultIfBlank(username, "xiaoman").trim();
        Long userId = ensureUserId(targetUser, "WEB");

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT yellow_stars, rainbow_stars, tarot_json, last_platform, updated_at " +
                "FROM user_study_sync WHERE user_id = ?", userId);

        if (rows.isEmpty()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("username", targetUser);
            empty.put("yellowStars", 0);
            empty.put("rainbowStars", 0);
            empty.put("collection", new LinkedHashMap<>());
            empty.put("lastPlatform", "WEB");
            empty.put("updatedAt", Instant.now().toString());
            return empty;
        }

        Map<String, Object> r = rows.get(0);
        Object collectionObj = parseCollection(String.valueOf(r.getOrDefault("tarot_json", "{}")));
        Object tsObj = r.get("updated_at");
        String updatedAt = tsObj instanceof Timestamp ts ? ts.toInstant().toString() : Instant.now().toString();

        Map<String, Object> state = new LinkedHashMap<>();
        state.put("username", targetUser);
        state.put("yellowStars", ((Number) r.getOrDefault("yellow_stars", 0)).intValue());
        state.put("rainbowStars", ((Number) r.getOrDefault("rainbow_stars", 0)).intValue());
        state.put("collection", collectionObj);
        state.put("lastPlatform", String.valueOf(r.getOrDefault("last_platform", "WEB")));
        state.put("updatedAt", updatedAt);
        return state;
    }

    public Map<String, Object> upsertSyncState(String resolvedUsername, Map<String, Object> body) {
        String targetUser = StringUtils.defaultIfBlank(resolvedUsername, "xiaoman").trim();
        String rawPlatform = body.get("platform") != null
                ? String.valueOf(body.get("platform"))
                : String.valueOf(body.getOrDefault("lastPlatform", "WEB"));
        String platform = normalizePlatform(rawPlatform);
        Long userId = ensureUserId(targetUser, platform);

        int yellowStars = Math.max(0, asInt(body.get("yellowStars"), 0));
        int rainbowStars = Math.max(0, asInt(body.get("rainbowStars"), 0));
        Object collection = body.get("collection") != null ? body.get("collection") : new LinkedHashMap<>();
        String tarotJson;
        try {
            tarotJson = objectMapper.writeValueAsString(collection);
        } catch (Exception e) {
            tarotJson = "{}";
        }

        Timestamp now = Timestamp.from(Instant.now());
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_study_sync WHERE user_id = ?", Integer.class, userId);
        if (count != null && count > 0) {
            jdbcTemplate.update(
                    "UPDATE user_study_sync SET yellow_stars = ?, rainbow_stars = ?, tarot_json = ?, " +
                    "last_platform = ?, updated_at = ? WHERE user_id = ?",
                    yellowStars, rainbowStars, tarotJson, platform, now, userId);
        } else {
            jdbcTemplate.update(
                    "INSERT INTO user_study_sync (user_id, yellow_stars, rainbow_stars, tarot_json, last_platform, updated_at) " +
                    "VALUES (?, ?, ?, ?, ?, ?)",
                    userId, yellowStars, rainbowStars, tarotJson, platform, now);
        }
        jdbcTemplate.update("UPDATE sys_user SET last_platform = ? WHERE id = ?", platform, userId);
        return getSyncState(targetUser);
    }

    private Long ensureUserId(String username, String platform) {
        List<Long> ids = jdbcTemplate.queryForList(
                "SELECT id FROM sys_user WHERE username = ?", Long.class, username);
        if (!ids.isEmpty()) {
            return ids.get(0);
        }
        jdbcTemplate.update(
                "INSERT INTO sys_user (username, password_hash, nickname, role, grade_label, avatar, last_platform) " +
                "VALUES (?, ?, ?, 'STUDENT', '一年级(2)班', '🦊', ?)",
                username, DigestUtils.sha256Hex("123456"), username + "同学", platform);
        return jdbcTemplate.queryForObject(
                "SELECT id FROM sys_user WHERE username = ?", Long.class, username);
    }

    private Object parseCollection(String json) {
        try {
            return StringUtils.isBlank(json) ? new LinkedHashMap<>() : objectMapper.readValue(json, Object.class);
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private static int asInt(Object o, int def) {
        if (o instanceof Number n) return n.intValue();
        try { return o == null ? def : Integer.parseInt(String.valueOf(o).trim()); }
        catch (Exception e) { return def; }
    }
    private static String normalizePlatform(String p) {
        if (StringUtils.isBlank(p)) return "WEB";
        String up = p.trim().toUpperCase();
        if (up.contains("ANDROID") || up.contains("APP")) return "ANDROID";
        if (up.contains("MINI") || up.contains("WX")) return "MINIPROGRAM";
        return "WEB";
    }
}
