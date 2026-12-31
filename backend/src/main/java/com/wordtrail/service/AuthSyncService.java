package com.wordtrail.service;

import com.wordtrail.security.JwtTokenUtil;
import org.apache.commons.codec.digest.DigestUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

@Service
public class AuthSyncService {
    private final JdbcTemplate jdbc;
    private final JwtTokenUtil tokens;
    private final PasswordEncoder passwords;

    public AuthSyncService(JdbcTemplate jdbc, JwtTokenUtil tokens, PasswordEncoder passwords) {
        this.jdbc = jdbc;
        this.tokens = tokens;
        this.passwords = passwords;
    }

    @Transactional
    public Map<String, Object> register(Map<String, Object> body) {
        String username = username(body);
        String hash = passwords.encode(password(body));
        String nickname = field(body, "nickname", StringUtils.left(username, 62) + "同学", 64);
        String grade = field(body, "gradeLabel", "一年级(2)班", 64);
        String avatar = field(body, "avatar", "🦊", 32);
        String platform = normalizePlatform(asStr(body.get("platform")));
        var holder = new GeneratedKeyHolder();
        try {
            jdbc.update(con -> {
                var statement = con.prepareStatement(
                        "INSERT INTO sys_user (username, password_hash, nickname, role, grade_label, avatar, last_platform) " +
                        "VALUES (?, ?, ?, 'STUDENT', ?, ?, ?)", new String[]{"id"});
                statement.setString(1, username);
                statement.setString(2, hash);
                statement.setString(3, nickname);
                statement.setString(4, grade);
                statement.setString(5, avatar);
                statement.setString(6, platform);
                return statement;
            }, holder);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该账号已注册");
        }
        Number key = holder.getKey();
        if (key == null) throw new IllegalStateException("用户主键生成失败");
        return session(key.longValue(), username, nickname, "STUDENT", grade, avatar, platform);
    }

    @Transactional
    public Map<String, Object> login(Map<String, Object> body) {
        String username = username(body);
        String password = password(body);
        var rows = jdbc.queryForList(
                "SELECT id, username, password_hash, nickname, role, grade_label, avatar, last_platform " +
                "FROM sys_user WHERE username = ?", username);
        if (rows.isEmpty()) throw invalidCredentials();
        var row = rows.get(0);
        long id = ((Number) row.get("id")).longValue();
        String hash = (String) row.get("password_hash");
        if (hash.matches("[0-9a-fA-F]{64}")) {
            // Only migrate verified legacy passwords. Never reactivate a shared demo credential.
            if (password.equals("123456") || !MessageDigest.isEqual(
                    DigestUtils.sha256Hex(password).getBytes(StandardCharsets.US_ASCII),
                    hash.getBytes(StandardCharsets.US_ASCII))) {
                throw invalidCredentials();
            }
            int changed = jdbc.update("UPDATE sys_user SET password_hash = ? WHERE id = ? AND password_hash = ?",
                    passwords.encode(password), id, hash);
            if (changed != 1) throw invalidCredentials();
        } else if (!passwords.matches(password, hash)) {
            throw invalidCredentials();
        }
        String platform = (String) row.get("last_platform");
        if (StringUtils.isNotBlank(asStr(body.get("platform")))) {
            platform = normalizePlatform(asStr(body.get("platform")));
            jdbc.update("UPDATE sys_user SET last_platform = ? WHERE id = ?", platform, id);
        }
        return session(id, (String) row.get("username"), (String) row.get("nickname"),
                (String) row.get("role"), (String) row.get("grade_label"), (String) row.get("avatar"), platform);
    }

    private Map<String, Object> session(long id, String username, String nickname, String role,
                                        String gradeLabel, String avatar, String platform) {
        var user = Map.of("id", id, "username", username, "nickname", nickname, "role", role,
                "gradeLabel", gradeLabel, "avatar", avatar, "lastPlatform", platform);
        return Map.of("user", user, "token", tokens.generateToken(id, username, role));
    }

    private static ResponseStatusException invalidCredentials() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "账号或密码错误");
    }

    private static String username(Map<String, Object> body) {
        if (!(body.get("username") instanceof String value) || value.isBlank() || value.trim().length() > 64)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请输入有效学习账号");
        return value.trim();
    }

    private static String password(Map<String, Object> body) {
        if (!(body.get("password") instanceof String value) || value.isBlank() || value.length() > 1024)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请输入有效密码");
        return value;
    }

    private static String field(Map<String, Object> body, String key, String fallback, int maxLength) {
        String value = StringUtils.defaultIfBlank(asStr(body.get(key)), fallback);
        if (value.length() > maxLength) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "个人资料过长");
        return value;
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
