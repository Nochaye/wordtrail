package com.wordtrail.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wordtrail.security.JwtTokenUtil;
import org.apache.commons.codec.digest.DigestUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AuthSyncService {

    private final JdbcTemplate jdbcTemplate;
    private final JwtTokenUtil jwtTokenUtil;
    private final ObjectMapper objectMapper;

    public AuthSyncService(JdbcTemplate jdbcTemplate, JwtTokenUtil jwtTokenUtil, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.jwtTokenUtil = jwtTokenUtil;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> loginOrRegister(Map<String, Object> body) {
        String username = StringUtils.trimToEmpty(asStr(body.get("username")));
        if (StringUtils.isBlank(username)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请输入学习账号");
        }
        String rawPassword = StringUtils.defaultIfBlank(asStr(body.get("password")), "123456");
        String passwordHash = DigestUtils.sha256Hex(rawPassword);
        String platform = normalizePlatform(asStr(body.get("platform")));

        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "SELECT id, username, password_hash, nickname, role, grade_label, avatar, last_platform " +
                "FROM sys_user WHERE username = ?", username);

        Map<String, Object> userRow;
        if (users.isEmpty()) {
            String nickname = StringUtils.defaultIfBlank(asStr(body.get("nickname")), username + "同学");
            String gradeLabel = StringUtils.defaultIfBlank(asStr(body.get("gradeLabel")), "一年级(2)班");
            String avatar = StringUtils.defaultIfBlank(asStr(body.get("avatar")), "🦊");
            Long newId = insertStudentUser(username, passwordHash, nickname, gradeLabel, avatar, platform);
            userRow = buildUserMap(newId, username, nickname, "STUDENT", gradeLabel, avatar, platform);
        } else {
            Map<String, Object> dbUser = users.get(0);
            String dbHash = String.valueOf(dbUser.get("password_hash"));
            if (!dbHash.equalsIgnoreCase(passwordHash)) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "密码错误（默认演示密码为 123456）");
            }
            Long uid = ((Number) dbUser.get("id")).longValue();
            if (StringUtils.isNotBlank(asStr(body.get("platform")))) {
                jdbcTemplate.update("UPDATE sys_user SET last_platform = ? WHERE id = ?", platform, uid);
            } else {
                platform = String.valueOf(dbUser.getOrDefault("last_platform", "WEB"));
            }
            userRow = buildUserMap(uid,
                    String.valueOf(dbUser.get("username")),
                    String.valueOf(dbUser.get("nickname")),
                    String.valueOf(dbUser.get("role")),
                    String.valueOf(dbUser.get("grade_label")),
                    String.valueOf(dbUser.get("avatar")),
                    platform);
        }

        Long uid = ((Number) userRow.get("id")).longValue();
        String role = String.valueOf(userRow.get("role"));
        String token = jwtTokenUtil.generateToken(uid, username, role);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("token", token);
        resp.put("user", userRow);
        return resp;
    }

    private Long insertStudentUser(String username, String passwordHash, String nickname,
                                   String gradeLabel, String avatar, String platform) {
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO sys_user (username, password_hash, nickname, role, grade_label, avatar, last_platform) " +
                    "VALUES (?, ?, ?, 'STUDENT', ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, username);
            ps.setString(2, passwordHash);
            ps.setString(3, nickname);
            ps.setString(4, gradeLabel);
            ps.setString(5, avatar);
            ps.setString(6, platform);
            return ps;
        }, keyHolder);
        Number key = keyHolder.getKey();
        return key != null ? key.longValue() : jdbcTemplate.queryForObject(
                "SELECT id FROM sys_user WHERE username = ?", Long.class, username);
    }

    private Map<String, Object> buildUserMap(Long id, String username, String nickname,
                                             String role, String gradeLabel, String avatar, String lastPlatform) {
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("id", id);
        u.put("username", username);
        u.put("nickname", nickname);
        u.put("role", role);
        u.put("gradeLabel", gradeLabel);
        u.put("avatar", avatar);
        u.put("lastPlatform", lastPlatform);
        return u;
    }

    private static String asStr(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
    private static String normalizePlatform(String p) {
        if (StringUtils.isBlank(p)) return "WEB";
        String up = p.trim().toUpperCase();
        if (up.contains("ANDROID") || up.contains("APP")) return "ANDROID";
        if (up.contains("MINI") || up.contains("WX")) return "MINIPROGRAM";
        return "WEB";
    }
}
