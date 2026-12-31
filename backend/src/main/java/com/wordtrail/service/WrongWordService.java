package com.wordtrail.service;

import com.wordtrail.security.StudyUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

import static com.wordtrail.service.StudyLedger.*;

@Service
@Transactional
public class WrongWordService {
    private final JdbcTemplate jdbcTemplate;
    private final StudyLedger ledger;

    public WrongWordService(JdbcTemplate jdbcTemplate, StudyLedger ledger) {
        this.jdbcTemplate = jdbcTemplate;
        this.ledger = ledger;
    }

    public Map<String, Object> snapshot(StudyUser user) {
        ledger.lock(user);
        long revision = jdbcTemplate.queryForObject("SELECT wrong_revision FROM sys_user WHERE id=?", Long.class, user.id());
        return Map.of("username", user.username(), "items", listWrongWords(user), "revision", revision);
    }

    private List<Map<String, Object>> listWrongWords(StudyUser user) {
        return jdbcTemplate.query(
                "SELECT id, word_sense_id, word, zh, book_name, unit_name, wrong_count, mastered, last_wrong_at " +
                "FROM user_wrong_word WHERE user_id = ? " +
                "ORDER BY mastered ASC, wrong_count DESC, last_wrong_at DESC",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("wordSenseId", rs.getString("word_sense_id"));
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
                user.id());
    }

    private record Word(String word, String zh, String sense, String book, String unit) {}

    public Map<String, Object> recordBatch(StudyUser user, Map<String, Object> body) {
        require(Set.of("operationId", "platform", "words").containsAll(body.keySet()));
        require(body.get("words") instanceof List<?> entries && !entries.isEmpty() && entries.size() <= 50);
        List<Word> batch = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Object item : (List<?>) body.get("words")) {
            require(item instanceof Map);
            Map<?, ?> row = (Map<?, ?>) item;
            require(Set.of("word", "zh", "wordSenseId", "bookName", "unitName").containsAll(row.keySet()));
            String word = text(row, "word", 64);
            String zh = text(row, "zh", 128);
            String sense = QuizCatalog.senseId(word, zh);
            require(!word.contains("|") && seen.add(sense));
            require(!row.containsKey("wordSenseId") || sense.equals(row.get("wordSenseId")));
            batch.add(new Word(word, zh, sense, text(row, "bookName", 128), text(row, "unitName", 128)));
        }
        var receipt = ledger.once(user, "wrong", body, () -> {
            for (Word w : batch) {
                int changed = jdbcTemplate.update("UPDATE user_wrong_word SET wrong_count=wrong_count+1, mastered=FALSE, " +
                        "book_name=?, unit_name=?, last_wrong_at=CURRENT_TIMESTAMP WHERE user_id=? AND word_sense_id=?",
                        w.book(), w.unit(), user.id(), w.sense());
                if (changed == 0) jdbcTemplate.update("INSERT INTO user_wrong_word " +
                        "(user_id,username,word,zh,word_sense_id,book_name,unit_name) VALUES (?,?,?,?,?,?,?)",
                        user.id(), user.username(), w.word(), w.zh(), w.sense(), w.book(), w.unit());
            }
            increment(user);
            return Map.of("updated", batch.size());
        });
        return response(user, receipt);
    }

    public Map<String, Object> markMastered(StudyUser user, Map<String, Object> body) {
        require(Set.of("operationId", "platform", "wordSenseId", "id", "expectedCount").containsAll(body.keySet()));
        require(body.containsKey("wordSenseId") != body.containsKey("id"));
        var receipt = ledger.once(user, "master", body, () -> {
            boolean byId = body.get("id") instanceof Number;
            Object key = byId ? body.get("id") : text(body, "wordSenseId", 193);
            var rows = jdbcTemplate.queryForList("SELECT id,wrong_count FROM user_wrong_word WHERE user_id=? AND " +
                    (byId ? "id=?" : "word_sense_id=?"), user.id(), key);
            if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "错词不存在");
            var row = rows.get(0);
            require(body.get("expectedCount") instanceof Integer);
            if (!row.get("wrong_count").equals(body.get("expectedCount"))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "该词已再次答错，请重新确认掌握状态");
            }
            jdbcTemplate.update("UPDATE user_wrong_word SET mastered=TRUE WHERE id=? AND user_id=?", row.get("id"), user.id());
            increment(user);
            return Map.of("success", true);
        });
        return response(user, receipt);
    }

    private void increment(StudyUser user) {
        jdbcTemplate.update("UPDATE sys_user SET wrong_revision=wrong_revision+1 WHERE id=?", user.id());
    }

    private Map<String, Object> response(StudyUser user, Map<String, Object> receipt) {
        var result = new LinkedHashMap<>(snapshot(user));
        result.putAll(receipt);
        return result;
    }
}
