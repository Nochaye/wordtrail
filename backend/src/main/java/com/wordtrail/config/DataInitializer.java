package com.wordtrail.config;

import com.wordtrail.service.LeaderboardService;
import org.apache.commons.codec.digest.DigestUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final LeaderboardService leaderboardService;

    public DataInitializer(JdbcTemplate jdbcTemplate, LeaderboardService leaderboardService) {
        this.jdbcTemplate = jdbcTemplate;
        this.leaderboardService = leaderboardService;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedUsersAndSync();
        seedLeaderboard();
        seedWrongWords();
        seedCustomWordsAndLogs();
        leaderboardService.listEntries(null);
        log.info("WordTrail 单词探险队数据库与缓存预热完成 (Port: 8088)");
    }

    private void seedUsersAndSync() {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM sys_user", Integer.class);
        if (count != null && count > 0) return;

        String pwdHash = DigestUtils.sha256Hex("123456");
        String insertUser = "INSERT INTO sys_user (username, password_hash, nickname, role, grade_label, avatar, last_platform) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";
        jdbcTemplate.update(insertUser, "xiaoman", pwdHash, "小满同学", "STUDENT", "一年级(2)班", "tarot/sun-fox.svg", "WEB");
        jdbcTemplate.update(insertUser, "lele", pwdHash, "乐乐同学", "STUDENT", "二年级(1)班", "tarot/bamboo-panda.svg", "MINIPROGRAM");
        jdbcTemplate.update(insertUser, "teacher", pwdHash, "李老师", "TEACHER", "小学英语组", "tarot/star-owl.svg", "WEB");

        Long xiaomanId = jdbcTemplate.queryForObject("SELECT id FROM sys_user WHERE username = 'xiaoman'", Long.class);
        Long leleId = jdbcTemplate.queryForObject("SELECT id FROM sys_user WHERE username = 'lele'", Long.class);
        String insertSync = "INSERT INTO user_study_sync (user_id, yellow_stars, rainbow_stars, tarot_json, last_platform) VALUES (?, ?, ?, ?, ?)";
        if (xiaomanId != null) {
            jdbcTemplate.update(insertSync, xiaomanId, 36, 5,
                    "{\"sun-fox\":2,\"cloud-bunny\":1,\"star-owl\":3,\"moon-cat\":1,\"rainbow-unicorn\":1,\"berry-hamster\":2,\"bamboo-panda\":1,\"coral-penguin\":1,\"crown-lion\":1,\"aurora-pegasus\":1,\"maple-shiba\":2,\"acorn-squirrel\":1}",
                    "WEB");
        }
        if (leleId != null) {
            jdbcTemplate.update(insertSync, leleId, 28, 3,
                    "{\"bamboo-panda\":2,\"cloud-bunny\":1,\"sun-fox\":1,\"tulip-hedgehog\":1}",
                    "MINIPROGRAM");
        }
    }

    private void seedLeaderboard() {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM game_leaderboard", Integer.class);
        if (count != null && count > 0) return;

        String sql = "INSERT INTO game_leaderboard (entry_code, name, avatar, unit_label, full_context, difficulty, platform, score, max_score, created_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        Instant base = Instant.now().minusSeconds(3600);
        jdbcTemplate.update(sql, "lb_seed_101", "小满同学", "tarot/sun-fox.svg", "一上 U1", "人教新起点 一年级上册 · Unit 1 School", "challenge", "WEB", 100, 100, Timestamp.from(base.plusSeconds(500)));
        jdbcTemplate.update(sql, "lb_seed_102", "乐乐同学", "tarot/bamboo-panda.svg", "二上 U4", "人教新起点 二年级上册 · Unit 4 In the Community", "basic", "MINIPROGRAM", 96, 100, Timestamp.from(base.plusSeconds(400)));
        jdbcTemplate.update(sql, "lb_seed_103", "朵朵宝贝", "tarot/cloud-bunny.svg", "一上 U3", "人教新起点 一年级上册 · Unit 3 Animals", "basic", "ANDROID", 95, 100, Timestamp.from(base.plusSeconds(300)));
        jdbcTemplate.update(sql, "lb_seed_104", "浩浩队长", "tarot/crown-lion.svg", "二下 U2", "人教新起点 二年级下册 · Unit 2 Weather", "challenge", "WEB", 92, 100, Timestamp.from(base.plusSeconds(200)));
        jdbcTemplate.update(sql, "lb_seed_105", "糖果小星", "tarot/aurora-pegasus.svg", "PEP三上 U2", "人教 PEP 三年级上册 · Unit 2 Colours", "challenge", "MINIPROGRAM", 90, 100, Timestamp.from(base.plusSeconds(100)));
        jdbcTemplate.update(sql, "lb_seed_106", "酷酷阿泽", "art/om-1f43b.svg", "PEP四下 U4", "人教 PEP 四年级下册 · Unit 4 At the farm", "basic", "ANDROID", 88, 100, Timestamp.from(base));
    }

    private void seedWrongWords() {
        Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM user_wrong_word", Integer.class);
        if (count != null && count > 0) return;

        String sql = "INSERT INTO user_wrong_word (username, word, zh, book_name, unit_name, wrong_count, mastered) VALUES (?, ?, ?, ?, ?, ?, ?)";
        jdbcTemplate.update(sql, "xiaoman", "pencil", "铅笔", "一年级上册(新起点)", "Unit 1 School", 3, false);
        jdbcTemplate.update(sql, "xiaoman", "ruler", "尺子", "一年级上册(新起点)", "Unit 1 School", 2, false);
        jdbcTemplate.update(sql, "xiaoman", "monkey", "猴子", "一年级上册(新起点)", "Unit 3 Animals", 2, false);
        jdbcTemplate.update(sql, "xiaoman", "apple", "苹果", "一年级上册(新起点)", "Unit 6 Fruit", 1, false);
        jdbcTemplate.update(sql, "xiaoman", "yellow", "黄色", "一年级上册(新起点)", "Unit 5 Colours", 1, true);

        jdbcTemplate.update(sql, "guest", "pencil", "铅笔", "一年级上册(新起点)", "Unit 1 School", 2, false);
        jdbcTemplate.update(sql, "guest", "ruler", "尺子", "一年级上册(新起点)", "Unit 1 School", 1, false);
        jdbcTemplate.update(sql, "guest", "monkey", "猴子", "一年级上册(新起点)", "Unit 3 Animals", 2, false);
        jdbcTemplate.update(sql, "guest", "apple", "苹果", "一年级上册(新起点)", "Unit 6 Fruit", 1, false);
        jdbcTemplate.update(sql, "guest", "yellow", "黄色", "二年级上册(新起点)", "Unit 2 Boys and Girls", 1, false);
    }

    private void seedCustomWordsAndLogs() {
        Integer customCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM edu_custom_word", Integer.class);
        if (customCount == null || customCount == 0) {
            String sql = "INSERT INTO edu_custom_word (grade_level, book_name, unit_name, word, zh, created_by) VALUES (?, ?, ?, ?, ?, ?)";
            jdbcTemplate.update(sql, "一年级", "一年级上册(新起点)", "Unit 1 School", "crayon", "蜡笔", "teacher");
            jdbcTemplate.update(sql, "二年级", "二年级上册(新起点)", "Unit 3 My Friends", "helpful", "乐于助人的", "teacher");
        }
        Integer logCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM sys_oper_log", Integer.class);
        if (logCount == null || logCount == 0) {
            jdbcTemplate.update(
                    "INSERT INTO sys_oper_log (module, action, method, ip, username, cost_ms) VALUES (?, ?, ?, ?, ?, ?)",
                    "系统启动模块", "初始化一二年级早教词库与跨端榜单", "DataInitializer.run", "127.0.0.1", "system", 12L);
        }
    }
}
