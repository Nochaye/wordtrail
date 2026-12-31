package db.migration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wordtrail.config.WrongWordOwnership;
import com.wordtrail.service.QuizCatalog;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.sql.*;
import java.util.*;

public class V2__Upgrade extends BaseJavaMigration {
    @Override
    public void migrate(Context context) throws Exception {
        var connection = context.getConnection();
        var jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
        boolean mysql = connection.getMetaData().getDatabaseProductName().equalsIgnoreCase("MySQL");
        new WrongWordOwnership(jdbc).afterPropertiesSet();
        jdbc.execute("ALTER TABLE sys_user ADD COLUMN wrong_revision BIGINT NOT NULL DEFAULT 0");
        jdbc.execute("ALTER TABLE user_study_sync ADD COLUMN revision BIGINT NOT NULL DEFAULT 0");
        jdbc.execute("ALTER TABLE game_leaderboard ADD COLUMN verified BOOLEAN NOT NULL DEFAULT FALSE");
        jdbc.execute("ALTER TABLE user_wrong_word ADD COLUMN word_sense_id VARCHAR(193)");
        if (mysql && index(connection, "user_wrong_word", "uk_user_word")) {
            jdbc.execute("ALTER TABLE user_wrong_word DROP INDEX uk_user_word");
        }
        if (!mysql) jdbc.execute("ALTER TABLE user_wrong_word DROP CONSTRAINT IF EXISTS uk_user_word");
        // Keep the most recent context/mastery, summing counts for the same owner and sense only.
        Map<List<Object>, Long> latest = new HashMap<>();
        for (var row : jdbc.queryForList("SELECT * FROM user_wrong_word ORDER BY last_wrong_at DESC, id DESC")) {
            var owner = row.get("user_id");
            String sense = QuizCatalog.senseId((String) row.get("word"), (String) row.get("zh"));
            long id = ((Number) row.get("id")).longValue();
            Long keep = owner == null ? null : latest.putIfAbsent(List.of(owner, sense), id);
            if (keep == null) {
                jdbc.update("UPDATE user_wrong_word SET word_sense_id=? WHERE id=?", sense, id);
            } else {
                jdbc.update("UPDATE user_wrong_word SET wrong_count=wrong_count+? WHERE id=?", row.get("wrong_count"), keep);
                jdbc.update("DELETE FROM user_wrong_word WHERE id=?", id);
            }
        }
        jdbc.execute(mysql ? "ALTER TABLE user_wrong_word MODIFY word_sense_id VARCHAR(193) NOT NULL"
                : "ALTER TABLE user_wrong_word ALTER COLUMN word_sense_id SET NOT NULL");
        jdbc.execute("ALTER TABLE user_wrong_word ADD CONSTRAINT uk_user_sense UNIQUE (user_id,word_sense_id)");
        jdbc.update("UPDATE user_wrong_word SET user_id=NULL WHERE user_id NOT IN (SELECT id FROM sys_user)");
        jdbc.execute("ALTER TABLE user_wrong_word ADD CONSTRAINT fk_wrong_owner FOREIGN KEY (user_id) REFERENCES sys_user(id) ON DELETE CASCADE");
        jdbc.execute("CREATE TABLE legacy_orphan_sync AS SELECT * FROM user_study_sync WHERE user_id NOT IN (SELECT id FROM sys_user)");
        if (!hasOwner(connection)) {
            jdbc.update("DELETE FROM user_study_sync WHERE user_id NOT IN (SELECT id FROM sys_user)");
            jdbc.execute("ALTER TABLE user_study_sync ADD CONSTRAINT fk_sync_user FOREIGN KEY (user_id) REFERENCES sys_user(id) ON DELETE CASCADE");
        }
        if (!index(connection, "user_wrong_word", "idx_wrong_user"))
            jdbc.execute("CREATE INDEX idx_wrong_user ON user_wrong_word(user_id,mastered)");
        if (!index(connection, "sys_oper_log", "idx_oper_log_time"))
            jdbc.execute("CREATE INDEX idx_oper_log_time ON sys_oper_log(created_at DESC)");
        jdbc.execute("CREATE INDEX idx_verified_score ON game_leaderboard(verified, score DESC, created_at DESC, id DESC)");
        normalizeAssets(jdbc);
    }

    private String tableName(Connection c, String name) throws SQLException {
        return c.getMetaData().storesUpperCaseIdentifiers() ? name.toUpperCase(Locale.ROOT) : name;
    }

    private boolean hasOwner(Connection c) throws SQLException {
        try (var keys = c.getMetaData().getImportedKeys(c.getCatalog(), null, tableName(c, "user_study_sync"))) {
            while (keys.next()) if ("sys_user".equalsIgnoreCase(keys.getString("PKTABLE_NAME"))) return true;
        }
        return false;
    }

    private boolean index(Connection c, String table, String name) throws SQLException {
        try (var keys = c.getMetaData().getIndexInfo(c.getCatalog(), null, tableName(c, table), false, false)) {
            while (keys.next()) if (name.equalsIgnoreCase(keys.getString("INDEX_NAME"))) return true;
        }
        return false;
    }

    private void normalizeAssets(JdbcTemplate jdbc) throws Exception {
        var json = new ObjectMapper();
        var catalog = new QuizCatalog(json);
        for (var row : jdbc.queryForList("SELECT id, avatar FROM game_leaderboard")) {
            jdbc.update("UPDATE game_leaderboard SET avatar=? WHERE id=?",
                    catalog.avatar((String) row.get("avatar")).id(), row.get("id"));
        }
        jdbc.update("UPDATE sys_user SET avatar='tarot/moon-owl.svg' WHERE avatar='tarot/star-owl.svg'");
        jdbc.update("UPDATE sys_user SET avatar='tarot/star-cat.svg' WHERE avatar='tarot/moon-cat.svg'");
        jdbc.execute("CREATE TABLE legacy_collections (user_id BIGINT PRIMARY KEY, original_json TEXT NOT NULL)");
        var cards = catalog.data.avatars().stream().filter(a -> a.rarity() != null).toList();
        for (var row : jdbc.queryForList("SELECT user_id,tarot_json FROM user_study_sync")) {
            var counts = new TreeMap<String, Integer>();
            String original = (String) row.get("tarot_json");
            try {
                json.readTree(original).fields().forEachRemaining(pair -> {
                    String key = pair.getKey();
                    var asset = key.matches("[1-9][0-9]?") && Integer.parseInt(key) <= cards.size()
                            ? cards.get(Integer.parseInt(key) - 1) : catalog.avatar(key);
                    int count = pair.getValue().asInt(0);
                    if (asset.rarity() != null && count > 0) counts.merge(asset.id(), count, Math::max);
                });
            } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
                // An unreadable historical snapshot stays available in the backup below.
            }
            String normalized = json.writeValueAsString(counts);
            if (!original.equals(normalized)) {
                jdbc.update("INSERT INTO legacy_collections VALUES (?,?)", row.get("user_id"), original);
                jdbc.update("UPDATE user_study_sync SET tarot_json=? WHERE user_id=?", normalized, row.get("user_id"));
            }
        }
    }
}
