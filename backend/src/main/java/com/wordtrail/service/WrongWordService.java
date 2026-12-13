package com.wordtrail.service;

import org.apache.commons.lang3.StringUtils;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class WrongWordService {

    private final JdbcTemplate jdbcTemplate;

    public WrongWordService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Map<String, Object>> listWrongWords(String username) {
        String target = StringUtils.defaultIfBlank(username, "xiaoman").trim();
        return jdbcTemplate.query(
                "SELECT id, word, zh, book_name, unit_name, wrong_count, mastered, last_wrong_at " +
                "FROM user_wrong_word WHERE username = ? " +
                "ORDER BY mastered ASC, wrong_count DESC, last_wrong_at DESC",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("word", rs.getString("word"));
                    m.put("zh", rs.getString("zh"));
                    m.put("bookName", rs.getString("book_name"));
                    m.put("unitName", rs.getString("unit_name"));
                    m.put("wrongCount", rs.getInt("wrong_count"));
                    m.put("mastered", rs.getBoolean("mastered"));
                    Timestamp ts = rs.getTimestamp("last_wrong_at");
                    m.put("lastWrongAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return m;
                },
                target);
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> recordBatch(String resolvedUsername, Map<String, Object> body) {
        String target = StringUtils.defaultIfBlank(resolvedUsername, "xiaoman").trim();
        Object rawWords = body.get("words");
        int updated = 0;
        Timestamp now = Timestamp.from(Instant.now());

        if (rawWords instanceof List<?> wordList) {
            for (Object itemObj : wordList) {
                if (!(itemObj instanceof Map<?, ?> rawMap)) continue;
                Map<String, Object> w = (Map<String, Object>) rawMap;
                String word = StringUtils.trimToEmpty(asStr(w.get("word")));
                if (StringUtils.isBlank(word)) continue;
                String zh = StringUtils.defaultIfBlank(asStr(w.get("zh")), "趣味词汇");
                String bookName = StringUtils.defaultIfBlank(asStr(w.get("bookName")), "一年级上册(新起点)");
                String unitName = StringUtils.defaultIfBlank(asStr(w.get("unitName")), "Unit 1 School");

                List<Long> existing = jdbcTemplate.queryForList(
                        "SELECT id FROM user_wrong_word WHERE username = ? AND LOWER(word) = LOWER(?)",
                        Long.class, target, word);
                if (!existing.isEmpty()) {
                    jdbcTemplate.update(
                            "UPDATE user_wrong_word SET wrong_count = wrong_count + 1, mastered = FALSE, " +
                            "zh = ?, book_name = ?, unit_name = ?, last_wrong_at = ? WHERE id = ?",
                            zh, bookName, unitName, now, existing.get(0));
                } else {
                    jdbcTemplate.update(
                            "INSERT INTO user_wrong_word (username, word, zh, book_name, unit_name, wrong_count, mastered, last_wrong_at) " +
                            "VALUES (?, ?, ?, ?, ?, 1, FALSE, ?)",
                            target, word, zh, bookName, unitName, now);
                }
                updated++;
            }
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("username", target);
        resp.put("updated", updated);
        resp.put("items", listWrongWords(target));
        return resp;
    }

    public Map<String, Object> markMastered(String resolvedUsername, Map<String, Object> body) {
        String target = StringUtils.defaultIfBlank(resolvedUsername, "xiaoman").trim();
        String word = StringUtils.trimToEmpty(asStr(body.get("word")));
        int rows = 0;
        if (StringUtils.isNotBlank(word)) {
            rows = jdbcTemplate.update(
                    "UPDATE user_wrong_word SET mastered = TRUE WHERE username = ? AND LOWER(word) = LOWER(?)",
                    target, word);
        } else if (body.get("id") instanceof Number idNum) {
            rows = jdbcTemplate.update(
                    "UPDATE user_wrong_word SET mastered = TRUE WHERE id = ?", idNum.longValue());
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", rows > 0);
        resp.put("username", target);
        resp.put("word", word);
        resp.put("items", listWrongWords(target));
        return resp;
    }

    private static String asStr(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
}
