package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.security.StudyUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.apache.commons.lang3.StringUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/custom-words")
public class CustomWordController {

    private final JdbcTemplate jdbcTemplate;

    public CustomWordController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public Map<String, Object> listCustomWords() {
        List<Map<String, Object>> items = jdbcTemplate.query(
                "SELECT id, grade_level, book_name, unit_name, word, zh, created_by, created_at " +
                "FROM edu_custom_word ORDER BY id DESC",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("gradeLevel", rs.getString("grade_level"));
                    m.put("bookName", rs.getString("book_name"));
                    m.put("unitName", rs.getString("unit_name"));
                    m.put("word", rs.getString("word"));
                    m.put("zh", rs.getString("zh"));
                    m.put("createdBy", rs.getString("created_by"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    m.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return m;
                });
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        return resp;
    }

    @PostMapping
    @OperLog(module = "教研词库模块", action = "新增自定义拓展词汇")
    public Map<String, Object> addCustomWord(@AuthenticationPrincipal StudyUser user, @RequestBody Map<String, Object> body) {
        String grade = StringUtils.defaultIfBlank(String.valueOf(body.getOrDefault("gradeLevel", "")), "一年级");
        String book = StringUtils.defaultIfBlank(String.valueOf(body.getOrDefault("bookName", "")), "一年级上册(新起点)");
        String unit = StringUtils.defaultIfBlank(String.valueOf(body.getOrDefault("unitName", "")), "Unit 1 School");
        String word = StringUtils.trimToEmpty(String.valueOf(body.getOrDefault("word", "")));
        String zh = StringUtils.defaultIfBlank(String.valueOf(body.getOrDefault("zh", "")), "拓展词汇");
        String creator = user.username();
        if (StringUtils.isNotBlank(word)) {
            jdbcTemplate.update(
                    "INSERT INTO edu_custom_word (grade_level, book_name, unit_name, word, zh, created_by) VALUES (?, ?, ?, ?, ?, ?)",
                    grade, book, unit, word, zh, creator);
        }
        return listCustomWords();
    }
}
