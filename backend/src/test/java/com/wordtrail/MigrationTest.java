package com.wordtrail;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import static org.assertj.core.api.Assertions.assertThat;

class MigrationTest {
    @Test
    void upgradeLegacySchemaWithoutReassigningOrphans() {
        String url = System.getenv().getOrDefault("WORDTRAIL_UPGRADE_TEST_URL","jdbc:h2:mem:upgrade;MODE=MySQL;DB_CLOSE_DELAY=-1");
        var source = new DriverManagerDataSource(url, System.getenv().getOrDefault("WORDTRAIL_TEST_USER","sa"),
                System.getenv().getOrDefault("WORDTRAIL_TEST_PASSWORD",""));
        var db = new JdbcTemplate(source);
        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V1__initial.sql")).execute(source);
        db.execute("ALTER TABLE user_wrong_word DROP COLUMN user_id");
        db.update("INSERT INTO sys_user(id,username,nickname,password_hash) VALUES(1,'alice','Alice','x')");
        db.update("INSERT INTO user_wrong_word(username,word,zh,wrong_count,mastered) VALUES " +
                "('alice','Orange','橙色',2,FALSE),('alice','orange','橙色',3,TRUE),('future','book','书',2,FALSE)");
        db.update("INSERT INTO user_study_sync(user_id,tarot_json) VALUES(1,?),(9,'{}')",
                "{\"1\":true,\"star-owl\":2,\"moon-cat\":1}");
        db.update("INSERT INTO game_leaderboard(entry_code,name,avatar,unit_label,full_context) VALUES ('old','old','tarot/sun-fox...','U1','test')");
        var flyway = Flyway.configure().dataSource(source).baselineOnMigrate(true).baselineVersion("0").load();
        flyway.migrate();
        db.update("INSERT INTO sys_user(username,nickname,password_hash) VALUES('future','F','x')");
        assertThat(flyway.migrate().migrationsExecuted).isZero();
        assertThat(db.queryForObject("SELECT wrong_count FROM user_wrong_word WHERE user_id=1 AND mastered=TRUE",Integer.class)).isEqualTo(5);
        assertThat(db.queryForObject("SELECT COUNT(*) FROM user_wrong_word WHERE user_id IS NULL",Integer.class)).isOne();
        assertThat(db.queryForObject("SELECT COUNT(*) FROM legacy_orphan_sync",Integer.class)).isOne();
        assertThat(db.queryForObject("SELECT tarot_json FROM user_study_sync",String.class)).contains("sun-fox","moon-owl","star-cat");
        assertThat(db.queryForObject("SELECT avatar FROM game_leaderboard WHERE verified=FALSE",String.class)).isEqualTo("sun-fox");
    }

    @Test
    void manualLayoutKeepsForeignKeyButRemovesSpellingOnlyConstraint() {
        String url = System.getenv().getOrDefault("WORDTRAIL_MANUAL_TEST_URL","jdbc:h2:mem:manual;MODE=MySQL;DB_CLOSE_DELAY=-1");
        var source = new DriverManagerDataSource(url, System.getenv().getOrDefault("WORDTRAIL_TEST_USER","sa"),
                System.getenv().getOrDefault("WORDTRAIL_TEST_PASSWORD",""));
        var db = new JdbcTemplate(source);
        new ResourceDatabasePopulator(new ClassPathResource("db/migration/V1__initial.sql")).execute(source);
        db.execute("ALTER TABLE user_study_sync ADD CONSTRAINT fk_sync_user FOREIGN KEY (user_id) REFERENCES sys_user(id) ON DELETE CASCADE");
        db.execute("ALTER TABLE user_wrong_word ADD CONSTRAINT uk_user_word UNIQUE (user_id,word)");
        db.execute("CREATE INDEX idx_wrong_user ON user_wrong_word(user_id,mastered)");
        db.execute("CREATE INDEX idx_oper_log_time ON sys_oper_log(created_at DESC)");
        db.update("INSERT INTO sys_user(id,username,nickname,password_hash) VALUES(1,'alice','Alice','x')");
        db.update("INSERT INTO user_study_sync(user_id,tarot_json) VALUES(1,'{}')");
        db.update("INSERT INTO user_wrong_word(user_id,username,word,zh) VALUES(1,'alice','orange','橙子')");
        Flyway.configure().dataSource(source).baselineOnMigrate(true).baselineVersion("0").load().migrate();
        db.update("INSERT INTO user_wrong_word(user_id,username,word,zh,word_sense_id) VALUES(1,'alice','orange','橙色','orange|橙色')");
        assertThat(db.queryForObject("SELECT COUNT(*) FROM user_wrong_word",Integer.class)).isEqualTo(2);
        db.update("DELETE FROM sys_user WHERE id=1");
        assertThat(db.queryForObject("SELECT COUNT(*) FROM user_study_sync",Integer.class)).isZero();
        assertThat(db.queryForObject("SELECT COUNT(*) FROM user_wrong_word",Integer.class)).isZero();
    }
}
