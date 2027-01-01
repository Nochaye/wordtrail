package com.wordtrail.service;

import com.wordtrail.security.StudyUser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class CustomWordService {
    public record Word(long id, String gradeLevel, String bookName, String unitName, String word,
                       String zh, String createdBy, Instant createdAt) {}

    private final JdbcTemplate jdbc;

    public CustomWordService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Word> list() {
        return jdbc.query("SELECT id, grade_level, book_name, unit_name, word, zh, created_by, created_at " +
                        "FROM edu_custom_word ORDER BY id DESC",
                (rs, i) -> new Word(rs.getLong("id"), rs.getString("grade_level"), rs.getString("book_name"),
                        rs.getString("unit_name"), rs.getString("word"), rs.getString("zh"),
                        rs.getString("created_by"), rs.getTimestamp("created_at").toInstant()));
    }

    @Transactional
    public List<Word> add(StudyUser user, Map<String, Object> body) {
        jdbc.update("INSERT INTO edu_custom_word (grade_level, book_name, unit_name, word, zh, created_by) " +
                        "VALUES (?, ?, ?, ?, ?, ?)",
                optional(body, "gradeLevel", 32, "一年级"),
                optional(body, "bookName", 128, "一年级上册(新起点)"),
                optional(body, "unitName", 128, "Unit 1 School"),
                StudyLedger.text(body, "word", 64),
                optional(body, "zh", 128, "拓展词汇"), user.username());
        return list();
    }

    private static String optional(Map<String,Object> body, String key, int max, String fallback) {
        Object value = body.get(key);
        return value == null || value instanceof String s && s.isBlank() ? fallback : StudyLedger.text(body, key, max);
    }
}
