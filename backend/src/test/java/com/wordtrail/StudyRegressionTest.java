package com.wordtrail;

import com.wordtrail.security.StudyUser;
import com.wordtrail.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.*;

@RegressionContext
class StudyRegressionTest {
    @Autowired JdbcTemplate db;
    @Autowired QuizCatalog catalog;
    @Autowired StudySyncService sync;
    @Autowired WrongWordService words;
    @Autowired LeaderboardService board;
    @Autowired StatsOverviewService stats;

    @Test
    @Transactional
    void overviewRetainsCountsLargerThanOneSignedInt() {
        for (int i = 0; i < 2; i++) {
            var u = account();
            db.update("INSERT INTO user_wrong_word(user_id,username,word,zh,wrong_count,word_sense_id) " +
                    "VALUES (?,?,'large','大',2147483647,'large|大')",u.id(),u.username());
        }
        assertThat(stats.topWrongWords()).anyMatch(row -> Long.valueOf(4294967294L).equals(row.get("wrongCount")));
    }

    private StudyUser account() {
        String name = UUID.randomUUID().toString();
        db.update("INSERT INTO sys_user(username,password_hash,nickname) VALUES (?,'unused','test')", name);
        return new StudyUser(db.queryForObject("SELECT id FROM sys_user WHERE username=?", Long.class, name), name);
    }

    private Map<String, Object> start() {
        var unit = catalog.data.units().get("sl-0-0");
        var questions = new ArrayList<Map<String, Object>>();
        unit.words().forEach((id, images) -> {
            List<String> options = new ArrayList<>(images.subList(0, 1 + questions.size() % 2));
            catalog.images.stream().filter(img -> !images.contains(img)).limit(4 - options.size()).forEach(options::add);
            questions.add(Map.of("wordSenseId", id, "options", options));
        });
        return Map.of("platform", "WEB", "version", catalog.data.version(), "difficulty", "basic",
                "unitId", "sl-0-0", "questions", questions);
    }

    private Map<String, Object> finish(StudyUser user) {
        return Map.of("type", "finish", "platform", "WEB", "roundId", sync.begin(user, start()).get("roundId"),
                "answers", List.of(1,3,1,3,1), "operationId", UUID.randomUUID().toString());
    }

    private Map<String, Object> draw() {
        return Map.of("type","draw","platform","ANDROID","pool","normal","operationId", UUID.randomUUID().toString());
    }

    private void concurrent(Runnable a, Runnable b) throws Exception {
        var threads = Executors.newFixedThreadPool(2);
        var gate = new CountDownLatch(1);
        try {
            var futures = List.of(a,b).stream().map(r -> threads.submit(() -> {
                gate.await();
                r.run();
                return true;
            })).toList();
            gate.countDown();
            for (var f : futures) assertThat(f.get(15, TimeUnit.SECONDS)).isTrue();
        } finally {
            threads.shutdownNow();
        }
    }

    @Test
    void firstWriteAndConcurrentDrawsPreserveBothChanges() throws Exception {
        var u = account();
        var a = finish(u);
        var b = finish(u);
        concurrent(() -> sync.apply(u,a), () -> sync.apply(u,b));
        assertThat(sync.getSyncState(u)).containsEntry("yellowStars",6).containsEntry("revision",2L);
        concurrent(() -> sync.apply(u,draw()), () -> sync.apply(u,draw()));
        assertThat(sync.getSyncState(u)).containsEntry("yellowStars",4).containsEntry("rainbowStars",2);
        assertThat(totalCards(u)).isEqualTo(2);
    }

    private int totalCards(StudyUser u) {
        return ((Map<?,?>) sync.getSyncState(u).get("collection")).values().stream().mapToInt(v -> (int)v).sum();
    }

    @Test
    void staleClientCannotRefundStarsAndRetriesDoNotRepeatDrawOrReward() {
        var u = account();
        db.update("INSERT INTO user_study_sync(user_id,yellow_stars,tarot_json) VALUES (?,7,'{}')",u.id());
        var finish = finish(u);
        var draw = draw();
        var receipt = sync.apply(u,draw).get("receipt");
        sync.apply(u,finish);
        assertThat(sync.apply(u,draw).get("receipt")).isEqualTo(receipt);
        sync.apply(u,finish);
        assertThat(sync.getSyncState(u)).containsEntry("yellowStars",9).containsEntry("rainbowStars",1);
        assertThat(totalCards(u)).isOne();
        var changed = new HashMap<>(finish);
        changed.put("operationId","another-finish");
        assertThatThrownBy(() -> sync.apply(u,changed)).isInstanceOf(ResponseStatusException.class);
        changed.put("operationId",draw.get("operationId"));
        assertThatThrownBy(() -> sync.apply(u,changed)).isInstanceOf(ResponseStatusException.class);
        var empty = account();
        assertThatThrownBy(() -> sync.apply(empty,draw())).isInstanceOf(ResponseStatusException.class);
        assertThat(sync.getSyncState(empty)).containsEntry("yellowStars",0).containsEntry("revision",0L);
    }

    private Map<String, Object> wrong(String meaning) {
        return Map.of("word","orange","zh",meaning,"unitName","U3","bookName","PEP");
    }

    private Map<String, Object> batch(String id) {
        return Map.of("operationId", id,"words", List.of(wrong("橙色"),wrong("橙子")));
    }

    @Test
    void simultaneousBatchesSeparateSensesAndStaleMasteryCannotHideAnotherMistake() throws Exception {
        var u = account();
        concurrent(() -> words.recordBatch(u,batch("device-a")), () -> words.recordBatch(u,batch("device-b")));
        words.recordBatch(u,batch("device-b"));
        var master = Map.<String,Object>of("operationId","master-one","wordSenseId","orange|橙色","expectedCount",2);
        words.markMastered(u,master);
        assertThat(db.queryForList("SELECT zh FROM user_wrong_word WHERE user_id=? AND mastered=TRUE", String.class,u.id()))
                .containsExactly("橙色");
        words.recordBatch(u,batch("device-c"));
        words.markMastered(u,master);
        var late = new HashMap<>(master);
        late.put("operationId","late-master");
        assertThatThrownBy(() -> words.markMastered(u,late)).isInstanceOf(ResponseStatusException.class);
        assertThat(db.queryForList("SELECT wrong_count FROM user_wrong_word WHERE user_id=? AND mastered=FALSE",Integer.class,u.id()))
                .containsExactly(3,3);
        assertThat(words.snapshot(u)).containsEntry("revision",4L);
    }

    @Test
    void validatesWholeBatchAndRollsBackFirstItemWhenSecondOverflows() {
        var u = account();
        assertThatThrownBy(() -> words.recordBatch(u, Map.of("operationId","too-many","words",Collections.nCopies(51,wrong("橙色")))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> words.recordBatch(u, Map.of("operationId","bad-last","words",List.of(wrong("橙色"),Map.of()))))
                .isInstanceOf(IllegalArgumentException.class);
        words.recordBatch(u,batch("initial1"));
        db.update("UPDATE user_wrong_word SET wrong_count=2147483647 WHERE user_id=? AND zh='橙子'",u.id());
        assertThatThrownBy(() -> words.recordBatch(u,batch("rollback"))).isInstanceOf(org.springframework.dao.DataAccessException.class);
        assertThat(db.queryForObject("SELECT wrong_count FROM user_wrong_word WHERE user_id=? AND zh='橙色'",Integer.class,u.id())).isOne();
        assertThat(db.queryForObject("SELECT COUNT(*) FROM study_operation WHERE user_id=?",Integer.class,u.id())).isOne();
    }

    @Test
    void invalidQuestionSetsAnswersOwnershipAndUnverifiedScoresCannotSettle() {
        var user = account();
        var other = account();
        for (var patch : List.of(Map.of("version","old"), Map.of("questions",List.of()),Map.of("unitId","missing"))) {
            var invalid = new HashMap<>(start());
            invalid.putAll(patch);
            assertThatThrownBy(() -> sync.begin(user,invalid)).isInstanceOf(IllegalArgumentException.class);
        }
        var attempt = new HashMap<>(finish(user));
        var submit = Map.<String,Object>of("name","A","roundId",attempt.get("roundId"));
        assertThatThrownBy(() -> board.submitEntry(user,submit)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> sync.apply(other,attempt)).isInstanceOf(ResponseStatusException.class);
        for (var invalid : List.of(List.of(1),List.of(3,3,1,3,1),List.of(1,0,1,3,1))) {
            attempt.put("answers", invalid);
            assertThatThrownBy(() -> sync.apply(user,attempt)).isInstanceOf(IllegalArgumentException.class);
        }
        attempt.put("answers",List.of(1,1,2,7,1));
        assertThat(sync.apply(user,attempt).get("receipt")).isEqualTo(Map.of("roundId",attempt.get("roundId"),
                "score",30,"maxScore",50,"yellowEarned",2,"rainbowEarned",0));
        assertThatThrownBy(() -> board.submitEntry(other,submit)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> board.submitEntry(user,Map.of("name","A","score",999,"roundId",attempt.get("roundId"))))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(board.submitEntry(user,submit).get("entry")).isEqualTo(board.submitEntry(user,submit).get("entry"));
    }

    @Test
    @Transactional
    void allAvatarsRoundTripAndExportOnlyVerifiedTop100() {
        db.update("UPDATE game_leaderboard SET verified=FALSE");
        assertThat(board.exportCsv().lines().count()).isOne();
        var u = account();
        assertThat(catalog.data.avatars()).hasSize(38);
        for (var a : catalog.data.avatars()) {
            var f = finish(u);
            sync.apply(u,f);
            var body = Map.<String,Object>of("roundId", f.get("roundId"), "name","A","avatarId",a.id());
            var entry = (Map<?,?>)board.submitEntry(u,body).get("entry");
            assertThat(entry.get("avatar")).isEqualTo(a.image());
            assertThat(board.listEntries(null)).anyMatch(entry::equals);
        }
        for (int i=38;i<100;i++) db.update("INSERT INTO game_leaderboard(entry_code,name,unit_label,full_context,score,verified) " +
                "VALUES (?,?,'U1','Test',60,TRUE)", "export-"+i, i==99 ? " =1+\"2\"" : "student");
        assertThat(board.listEntries(" all ")).isEqualTo(board.listEntries(null));
        assertThat(board.listEntries(" android ")).isEmpty();
        assertThat(board.listEntries(" web ")).hasSize(100);
        String top = board.exportCsv();
        assertThat(top.lines().count()).isEqualTo(101);
        assertThat(top).contains("\"' =1+\"\"2\"\"\"");
        db.update("INSERT INTO game_leaderboard(entry_code,name,unit_label,full_context,verified) VALUES ('tail','tail','U1','test',TRUE)");
        assertThat(board.exportCsv()).isEqualTo(top);
        db.update("UPDATE game_leaderboard SET name='line1\nline2' WHERE entry_code='export-99'");
        assertThat(board.exportCsv()).contains("\"line1\nline2\"");
    }
}
