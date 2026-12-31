package com.wordtrail.service;

import com.wordtrail.security.StudyUser;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.Set;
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

    private final StudyLedger ledger;
    private final QuizCatalog catalog;

    public LeaderboardService(JdbcTemplate jdbcTemplate, RedisLeaderboardCacheService cacheService,
                              StudyLedger ledger, QuizCatalog catalog) {
        this.ledger = ledger;
        this.catalog = catalog;
        this.jdbcTemplate = jdbcTemplate;
        this.cacheService = cacheService;
    }

    public List<Map<String, Object>> listEntries(String platform) {
        boolean filter = StringUtils.isNotBlank(platform) && !"ALL".equalsIgnoreCase(platform);
        var rows = entries((filter ? "AND UPPER(platform)=? " : "") +
                "ORDER BY score DESC, created_at DESC, id DESC LIMIT 100",
                filter ? new Object[]{platform.trim().toUpperCase()} : new Object[0]);
        if (!filter) rows.forEach(cacheService::cacheEntry);
        return rows;
    }

    private List<Map<String, Object>> entries(String clause, Object... args) {
        return jdbcTemplate.query("SELECT * FROM game_leaderboard WHERE verified=TRUE " + clause,
                (rs, i) -> mapRow(rs.getString("entry_code"), rs.getString("name"),
                        rs.getString("avatar"), rs.getString("unit_label"),
                        rs.getString("full_context"), rs.getString("difficulty"),
                        rs.getString("platform"), rs.getInt("score"),
                        rs.getInt("max_score"), rs.getTimestamp("created_at")), args);
    }

    @Transactional
    public Map<String, Object> submitEntry(StudyUser user, Map<String, Object> body) {
        StudyLedger.require(Set.of("roundId", "name", "avatarId").containsAll(body.keySet()));
        String id = StudyLedger.text(body, "roundId", 36);
        String name = StudyLedger.text(body, "name", 60);
        String avatar = catalog.avatar(String.valueOf(body.get("avatarId"))).id();
        ledger.lock(user);
        var rows = jdbcTemplate.queryForList("SELECT * FROM study_round WHERE id=? AND user_id=?", id, user.id());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "未找到练习");
        var round = rows.get(0);
        if (round.get("score") == null) throw new ResponseStatusException(HttpStatus.CONFLICT, "练习尚未结算");
        String code = (String) round.get("entry_code");
        if (code == null) {
            code = "lb_" + UUID.randomUUID();
            jdbcTemplate.update("INSERT INTO game_leaderboard(entry_code,name,avatar,unit_label,full_context," +
                            "difficulty,platform,score,max_score,verified) VALUES(?,?,?,?,?,?,?,?,?,TRUE)",
                    code, name, avatar, round.get("unit_label"), round.get("full_context"), round.get("difficulty"),
                    round.get("platform"), round.get("score"), round.get("max_score"));
            jdbcTemplate.update("UPDATE study_round SET entry_code=? WHERE id=?", code, id);
        }
        return Map.of("entry", entries("AND entry_code=?", code).get(0), "entries", listEntries(null));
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
        var asset = catalog.avatar(avatar);
        m.put("avatarId", asset.id());
        m.put("avatar", asset.image());
        m.put("unitLabel", unitLabel);
        m.put("fullContext", fullContext);
        m.put("difficulty", difficulty);
        m.put("platform", platform);
        m.put("score", score);
        m.put("maxScore", maxScore);
        m.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
        return m;
    }

    static String csvSafe(Object o) {
        String s = o == null ? "" : String.valueOf(o).replace("\"", "\"\"");
        if (s.matches("(?s)^[\\p{Z}\\p{C}]*[=+@＝＋－＠\\-\\t\\r\\n].*")) s = "'" + s;
        return "\"" + s + "\"";
    }
}
