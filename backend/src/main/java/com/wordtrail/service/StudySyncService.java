package com.wordtrail.service;

import com.wordtrail.security.StudyUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.util.*;

import static com.wordtrail.service.StudyLedger.*;

@Service
@Transactional
public class StudySyncService {
    private final JdbcTemplate jdbc;
    private final StudyLedger ledger;
    private final QuizCatalog catalog;
    private final SecureRandom random = new SecureRandom();

    public StudySyncService(JdbcTemplate jdbc, StudyLedger ledger, QuizCatalog catalog) {
        this.jdbc = jdbc;
        this.ledger = ledger;
        this.catalog = catalog;
    }

    public Map<String, Object> getSyncState(StudyUser user) {
        var rows = jdbc.query("SELECT * FROM user_study_sync WHERE user_id=?", (rs, i) -> Map.<String, Object>of(
                "username", user.username(), "revision", rs.getLong("revision"),
                "yellowStars", rs.getInt("yellow_stars"), "rainbowStars", rs.getInt("rainbow_stars"),
                "collection", ledger.decode(rs.getString("tarot_json")), "lastPlatform", rs.getString("last_platform"),
                "updatedAt", rs.getTimestamp("updated_at").toInstant().toString()), user.id());
        return rows.isEmpty() ? Map.of("username", user.username(), "revision", 0L, "yellowStars", 0,
                "rainbowStars", 0, "collection", Map.of(), "lastPlatform", "WEB") : rows.get(0);
    }

    // Freeze the validated question order and derive the answer key from the server's catalog.
    public Map<String, Object> begin(StudyUser user, Map<String, Object> body) {
        require(body.keySet().equals(Set.of("version", "unitId", "difficulty", "questions", "platform")));
        require(catalog.data.version().equals(body.get("version")));
        String unitId = text(body, "unitId", 64);
        String difficulty = text(body, "difficulty", 16);
        require(Set.of("basic", "challenge").contains(difficulty));
        var unit = catalog.data.units().get(unitId);
        boolean practice = unitId.equals("wrong");
        require(unit != null || practice);
        require(body.get("questions") instanceof List<?>);
        var questions = (List<?>) body.get("questions");
        require(practice ? !questions.isEmpty() && questions.size() <= 8 : questions.size() == unit.count());
        var seen = new HashSet<String>();
        var key = new ArrayList<Integer>();
        for (var raw : questions) {
            require(raw instanceof Map);
            var q = (Map<?, ?>) raw;
            require(q.keySet().equals(Set.of("wordSenseId", "options")));
            String sense = text(q, "wordSenseId", 193);
            require(seen.add(sense));
            Collection<String> images = practice ? catalog.senses.get(sense) : unit.words().get(sense);
            require(images != null);
            if (practice) require(jdbc.queryForObject("SELECT COUNT(*) FROM user_wrong_word WHERE user_id=? AND word_sense_id=?",
                    Integer.class, user.id(), sense) == 1);
            require(q.get("options") instanceof List<?> list && list.size() == 4 && new HashSet<>(list).size() == 4);
            var options = (List<?>) q.get("options");
            int mask = 0;
            for (int i = 0; i < 4; i++) {
                require(catalog.images.contains(options.get(i)));
                if (images.contains(options.get(i))) mask |= 1 << i;
            }
            require(Integer.bitCount(mask) == 1 + key.size() % 2);
            key.add(mask);
        }
        String id = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO study_round(id,user_id,version,unit_label,full_context,difficulty,platform,questions,max_score)" +
                " VALUES(?,?,?,?,?,?,?,?,?)", id, user.id(), catalog.data.version(),
                practice ? "错词特训" : unit.label(), practice ? "错词本 · 看图听音特训闯关" : unit.context(),
                difficulty, platform(body), ledger.encode(Map.of("questions", questions, "key", key)), key.size() * 10);
        return Map.of("roundId", id);
    }

    public Map<String, Object> apply(StudyUser user, Map<String, Object> body) {
        String type = text(body, "type", 16);
        require(type.equals("draw") || type.equals("finish"));
        var fields = type.equals("draw") ? Set.of("operationId", "type", "platform", "pool")
                : Set.of("operationId", "type", "platform", "roundId", "answers");
        require(body.keySet().equals(fields));
        var receipt = ledger.once(user, type, body, () -> {
            String platform = platform(body);
            jdbc.update("INSERT INTO user_study_sync(user_id,tarot_json) SELECT ?, '{}' " +
                    "WHERE NOT EXISTS (SELECT 1 FROM user_study_sync WHERE user_id=?)", user.id(), user.id());
            var result = type.equals("draw") ? draw(user, body) : finish(user, body);
            jdbc.update("UPDATE user_study_sync SET revision=revision+1, last_platform=?, updated_at=CURRENT_TIMESTAMP WHERE user_id=?",
                    platform, user.id());
            jdbc.update("UPDATE sys_user SET last_platform=? WHERE id=?", platform, user.id());
            return result;
        });
        return Map.of("state", getSyncState(user), "receipt", receipt);
    }

    private Map<String, Object> draw(StudyUser user, Map<String, Object> body) {
        String pool = text(body, "pool", 16);
        require(pool.equals("normal") || pool.equals("rare"));
        String column = pool.equals("normal") ? "yellow_stars" : "rainbow_stars";
        if (jdbc.update("UPDATE user_study_sync SET " + column + "=" + column + "-1 WHERE user_id=? AND " + column + ">0",
                user.id()) == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "星星不足，请同步后重试");
        var counts = ledger.decode(jdbc.queryForObject("SELECT tarot_json FROM user_study_sync WHERE user_id=?", String.class, user.id()));
        var weighted = new ArrayList<String>();
        for (var card : catalog.pool(pool)) {
            weighted.addAll(Collections.nCopies(counts.containsKey(card.id()) ? 1 : 3, card.id()));
        }
        String card = weighted.get(random.nextInt(weighted.size()));
        int owned = ((Number) counts.getOrDefault(card, 0)).intValue();
        counts.put(card, Math.addExact(owned, 1));
        jdbc.update("UPDATE user_study_sync SET tarot_json=? WHERE user_id=?", ledger.encode(counts), user.id());
        return Map.of("cardId", card, "isNew", owned == 0);
    }

    private Map<String, Object> finish(StudyUser user, Map<String, Object> body) {
        String id = text(body, "roundId", 36);
        var rows = jdbc.queryForList("SELECT questions,score,max_score FROM study_round WHERE id=? AND user_id=?", id, user.id());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "未找到练习");
        var row = rows.get(0);
        if (row.get("score") != null) throw new ResponseStatusException(HttpStatus.CONFLICT, "本局已经结算");
        var key = (List<?>) ledger.decode(row.get("questions")).get("key");
        require(body.get("answers") instanceof List<?> list && list.size() == key.size());
        var answers = (List<?>) body.get("answers");
        int score = 0;
        for (int i = 0; i < key.size(); i++) {
            require(answers.get(i) instanceof Integer);
            int selected = (int) answers.get(i);
            int correct = (int) key.get(i);
            require(selected > 0 && selected < 16 && (i % 2 == 1 || Integer.bitCount(selected) == 1));
            if (selected == correct) score += 10;
            else if (i % 2 == 1 && Integer.bitCount(selected & correct) > Math.max(0, Integer.bitCount(selected) - 2)) score += 5;
        }
        int max = (int) row.get("max_score");
        int yellow = score * 10 >= max * 8 ? 3 : score * 10 >= max * 6 ? 2 : 1;
        int rainbow = score == max ? 1 : 0;
        jdbc.update("UPDATE study_round SET score=?,answers=? WHERE id=? AND user_id=?", score, ledger.encode(answers), id, user.id());
        jdbc.update("UPDATE user_study_sync SET yellow_stars=yellow_stars+?, rainbow_stars=rainbow_stars+? WHERE user_id=?",
                yellow, rainbow, user.id());
        return Map.of("roundId", id, "score", score, "maxScore", max, "yellowEarned", yellow, "rainbowEarned", rainbow);
    }

    private String platform(Map<String, Object> body) {
        String platform = text(body, "platform", 16);
        require(Set.of("WEB", "ANDROID", "MINIPROGRAM").contains(platform));
        return platform;
    }
}
