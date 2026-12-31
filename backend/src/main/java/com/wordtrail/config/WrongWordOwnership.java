package com.wordtrail.config;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.jdbc.core.JdbcTemplate;

/** Upgrade existing username-only databases before serving any requests. */
public class WrongWordOwnership implements InitializingBean {
    private final JdbcTemplate jdbc;

    public WrongWordOwnership(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void afterPropertiesSet() {
        boolean upgraded = Boolean.TRUE.equals(jdbc.query("SELECT * FROM user_wrong_word WHERE 1=0", rs -> {
            var meta = rs.getMetaData();
            for (int i = 1; i <= meta.getColumnCount(); i++) {
                if ("user_id".equalsIgnoreCase(meta.getColumnName(i))) return true;
            }
            return false;
        }));
        if (upgraded) return;
        jdbc.execute("ALTER TABLE user_wrong_word ADD COLUMN user_id BIGINT");
        // Backfill only on upgrade. Orphan rows must not be inherited by future registrations.
        jdbc.update("UPDATE user_wrong_word SET user_id = " +
                "(SELECT id FROM sys_user WHERE sys_user.username = user_wrong_word.username) " +
                "WHERE user_id IS NULL");
    }
}
