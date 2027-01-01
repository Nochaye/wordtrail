package com.wordtrail;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wordtrail.config.WrongWordOwnership;
import com.wordtrail.security.JwtTokenUtil;
import org.apache.commons.codec.digest.DigestUtils;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@RegressionContext
@AutoConfigureMockMvc
class SecurityRegressionTest {
    private static final String PASSWORD = " long password with spaces ";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @SpyBean JwtTokenUtil tokens;

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body));
        return mvc.perform(request);
    }

    private ResultActions auth(String action, String name, String password) throws Exception {
        return send(post("/api/auth/" + action), null, Map.of("username", name, "password", password,
                "role", "ADMIN", "platform", "WEB"));
    }

    private JsonNode register(String name) throws Exception {
        return json.readTree(auth("register", name, PASSWORD).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("STUDENT"))
                .andExpect(jsonPath("$.user.id").isNumber()).andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn().getResponse().getContentAsByteArray());
    }

    private int count(String sql, Object... args) {
        return db.queryForObject("SELECT COUNT(*) FROM " + sql, Integer.class, args);
    }

    @Test
    void firstRegistrationIsAtomicAndLoginDoesNotProvision() throws Exception {
        auth("login", "newstudent", PASSWORD).andExpect(status().isUnauthorized());
        assertThat(count("sys_user WHERE username='newstudent'")).isZero();
        register("newstudent");
        auth("register", "newstudent", PASSWORD).andExpect(status().isConflict());
        auth("login", "newstudent", PASSWORD.trim()).andExpect(status().isUnauthorized());
        auth("login", "newstudent", PASSWORD).andExpect(status().isOk());
        assertThat(count("sys_user WHERE username='newstudent'")).isOne();
        for (String action : new String[]{"login", "register"}) {
            auth(action, "blank", "  ").andExpect(status().isBadRequest());
            send(post("/api/auth/" + action), null, Map.of("username","blank")).andExpect(status().isBadRequest());
        }
    }

    @Test
    void signingFailureRollsBackAndDoesNotLeakDetails() throws Exception {
        doThrow(new IllegalStateException("private-detail")).when(tokens)
                .generateToken(anyLong(), eq("rollback"), anyString());
        auth("register", "rollback", PASSWORD).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("INTERNAL_ERROR")).andExpect(jsonPath("$.traceId").isNotEmpty())
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("private-detail"))));
        assertThat(count("sys_user WHERE username='rollback'")).isZero();
    }

    @Test
    void saltsAreIndependentAndOnlyVerifiedNonDemoLegacyHashesMigrate() throws Exception {
        assertThat(count("sys_user WHERE username IN ('xiaoman','lele','teacher')")).isZero();
        register("salt1");
        register("salt2");
        var hashes = db.queryForList("SELECT password_hash FROM sys_user WHERE username IN ('salt1','salt2')", String.class);
        assertThat(hashes).hasSize(2).doesNotHaveDuplicates().allMatch(h -> h.length() == 96);
        db.update("UPDATE sys_user SET password_hash=? WHERE username='salt1'", DigestUtils.sha256Hex(PASSWORD));
        auth("login", "salt1", "incorrect").andExpect(status().isUnauthorized());
        assertThat(count("sys_user WHERE username='salt1' AND password_hash=?", DigestUtils.sha256Hex(PASSWORD))).isOne();
        auth("login", "salt1", PASSWORD).andExpect(status().isOk());
        assertThat(count("sys_user WHERE username='salt1' AND LENGTH(password_hash)=96")).isOne();
        db.update("UPDATE sys_user SET password_hash=? WHERE username='salt2'", DigestUtils.sha256Hex("123456"));
        auth("login", "salt2", "123456").andExpect(status().isUnauthorized());
    }

    @Test
    void failClosedWithoutSigningSecret() {
        for (String secret : new String[]{"", "short", " ".repeat(40)}) {
            assertThatThrownBy(() -> new JwtTokenUtil(secret, 60, new MockEnvironment()))
                    .isInstanceOf(IllegalStateException.class);
        }
    }

    @Test
    void demoRequiresAnIsolatedDatabaseAndSeparateSigningKeys() {
        var env = new MockEnvironment();
        env.setActiveProfiles("demo");
        env.setProperty("spring.datasource.url", "jdbc:h2:file:existing");
        assertThatThrownBy(() -> new JwtTokenUtil("", 60, env)).isInstanceOf(IllegalStateException.class);
        env.setProperty("spring.datasource.url", "jdbc:h2:mem:demo");
        var first = new JwtTokenUtil("", 60, env);
        var second = new JwtTokenUtil("", 60, env);
        var issued = first.generateToken(1, "demo", "STUDENT");
        assertThat(first.decoder().decode(issued).getSubject()).isEqualTo("demo");
        assertThatThrownBy(() -> second.decoder().decode(issued))
                .isInstanceOf(org.springframework.security.oauth2.jwt.JwtException.class);
        env.setActiveProfiles("prod","demo");
        assertThatThrownBy(() -> new JwtTokenUtil("", 60, env)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void personalEndpointsRejectMissingExpiredAndDeletedIdentities() throws Exception {
        var user = register("expired");
        String token = user.path("token").asText();
        var shortLived = new JwtTokenUtil("regression-test-only-0123456789-abcdef", 1, new MockEnvironment());
        String expired = shortLived.generateToken(user.at("/user/id").asLong(), "expired", "STUDENT");
        Thread.sleep(1100);
        send(get("/api/sync/state"), expired, null).andExpect(status().isUnauthorized());
        db.update("DELETE FROM sys_user WHERE username='expired'");
        int users = count("sys_user"), words = count("user_wrong_word"), states = count("user_study_sync");
        for (String invalid : new String[]{null, "malformed", token, expired}) {
            for (String url : new String[]{"/api/sync/state","/api/wrong-words"}) {
                send(get(url).param("username","missing"), invalid, null).andExpect(status().isUnauthorized());
            }
            for (String url : new String[]{"/api/sync/state","/api/sync/round","/api/leaderboard","/api/wrong-words/batch","/api/wrong-words/master"}) {
                send(post(url), invalid, Map.of("username","missing")).andExpect(status().isUnauthorized());
            }
        }
        assertThat(count("sys_user")).isEqualTo(users);
        assertThat(count("user_wrong_word")).isEqualTo(words);
        assertThat(count("user_study_sync")).isEqualTo(states);
    }

    @Test
    void personalReadsWritesAndMasterByIdUseOwner() throws Exception {
        String a = register("alice").path("token").asText();
        String b = register("bob").path("token").asText();
        send(post("/api/sync/state"), a, Map.of("yellowStars", 7)).andExpect(status().isBadRequest());
        db.update("INSERT INTO user_study_sync(user_id,yellow_stars,tarot_json) SELECT id,7,'{}' FROM sys_user WHERE username='alice'");
        send(get("/api/sync/state"), b, null).andExpect(jsonPath("$.yellowStars").value(0));
        for (String url : new String[]{"/api/sync/state","/api/wrong-words"}) {
            send(get(url).param("username","alice"), b, null).andExpect(status().isForbidden());
        }
        for (String url : new String[]{"/api/sync/state","/api/sync/round","/api/leaderboard","/api/wrong-words/batch","/api/wrong-words/master"}) {
            send(post(url), b, Map.of("username","alice")).andExpect(status().isForbidden());
            send(post(url), b, Map.of("userId",-1)).andExpect(status().isForbidden());
        }
        var batch = Map.of("operationId","test-add", "words", new Object[]{Map.of("word","book","zh","书","bookName","一上","unitName","U1")});
        var result = send(post("/api/wrong-words/batch"), a, batch).andExpect(status().isOk());
        long wordId = json.readTree(result.andReturn().getResponse().getContentAsByteArray()).at("/items/0/id").asLong();
        send(get("/api/wrong-words"), b, null).andExpect(jsonPath("$.items").isEmpty());
        send(post("/api/wrong-words/master"), b, Map.of("operationId","by-id-test","id",wordId,"expectedCount",1)).andExpect(status().isNotFound());
        send(post("/api/wrong-words/master"), b, Map.of("operationId","by-sense","wordSenseId","book|书","expectedCount",1)).andExpect(status().isNotFound());
        send(get("/api/wrong-words"), a, null).andExpect(jsonPath("$.items[0].mastered").value(false));
        send(post("/api/wrong-words/master"), a, Map.of("operationId","by-id-test","id",wordId,"expectedCount",1)).andExpect(jsonPath("$.success").value(true));
        send(get("/api/sync/state"), a, null).andExpect(jsonPath("$.yellowStars").value(7));
    }

    @Test
    void publicOverviewTeachingAndOperationsHaveDifferentScopes() throws Exception {
        String member = register("educator").path("token").asText();
        var body = Map.of("word","chair","createdBy","fake");
        for (String token : new String[]{null, member}) {
            var denied = token == null ? status().isUnauthorized() : status().isForbidden();
            send(get("/api/stats/overview"),token,null).andExpect(status().isOk())
                    .andExpect(jsonPath("$.topWrongWords").isArray()).andExpect(jsonPath("$.recentLogs").doesNotExist())
                    .andExpect(jsonPath("$.framework").doesNotExist());
            send(post("/api/custom-words"),token,body).andExpect(denied);
            send(get("/api/stats/export"),token,null).andExpect(denied);
            send(get("/api/stats/admin"),token,null).andExpect(denied);
            send(get("/actuator/metrics"),token,null).andExpect(denied);
        }
        db.update("UPDATE sys_user SET role='TEACHER' WHERE username='educator'");
        send(post("/api/custom-words"),member,body).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].createdBy").value("educator"));
        send(get("/api/stats/export"),member,null).andExpect(status().isOk());
        send(get("/api/stats/admin"),member,null).andExpect(status().isForbidden());
        send(get("/actuator/health"),member,null).andExpect(status().isForbidden());
        db.update("UPDATE sys_user SET role='ADMIN' WHERE username='educator'");
        send(get("/api/stats/admin"),member,null).andExpect(status().isOk()).andExpect(jsonPath("$.recentLogs").isArray());
        send(get("/actuator/metrics"),member,null).andExpect(status().isOk());
        db.update("UPDATE sys_user SET role='STUDENT' WHERE username='educator'");
        send(get("/api/stats/export"),member,null).andExpect(status().isForbidden());
    }

    @Test
    void leaderboardQuotaFollowsTheStudentAndAuditUsesTheSocketPeer() throws Exception {
        var a = register("quota-a").path("token").asText();
        var b = register("quota-b").path("token").asText();
        var body = Map.of("name","Test","avatarId","sun-fox","roundId","absent");
        for (int i = 0; i < 11; i++) {
            send(post("/api/leaderboard").header("X-Forwarded-For","192.0.2." + i), a, body)
                    .andExpect(i < 10 ? status().isNotFound() : status().isTooManyRequests());
        }
        send(post("/api/leaderboard").header("X-Forwarded-For","192.0.2.1"), b, body)
                .andExpect(status().isNotFound());
        assertThat(db.queryForObject("SELECT ip FROM sys_oper_log WHERE username='quota-b' ORDER BY id DESC LIMIT 1",
                String.class)).isEqualTo("127.0.0.1");
    }

    @Test
    void legacyPlatformNamesAreNormalizedButOperationsAndCustomWordsRemainStrict() throws Exception {
        var result = register("platform");
        String token = result.path("token").asText();
        for (String alias : new String[]{"WECHAT", "wx", "MiniProgram"}) {
            send(post("/api/auth/login"), null, Map.of("username","platform","password",PASSWORD,"platform",alias))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.user.lastPlatform").value("MINIPROGRAM"));
        }
        send(post("/api/sync/state"), token, Map.of("type","draw","operationId","platform-test",
                "pool","normal","platform","WECHAT")).andExpect(status().isBadRequest());
        db.update("UPDATE sys_user SET role='TEACHER' WHERE username='platform'");
        int before = count("edu_custom_word");
        for (Object invalid : new Object[]{"   ", "x".repeat(65), 0, true, Map.of()}) {
            send(post("/api/custom-words"),token,Map.of("word",invalid)).andExpect(status().isBadRequest());
        }
        assertThat(count("edu_custom_word")).isEqualTo(before);
        send(post("/api/custom-words"), token, Map.of("word"," apple ","zh","苹果","createdBy","someone"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].createdBy").value("platform"))
                .andExpect(jsonPath("$.items[0].word").value("apple"))
                .andExpect(jsonPath("$.items[0].gradeLevel").value("一年级"));
    }

    @Test
    void corsAllowsOnlyConfiguredOrigins() throws Exception {
        for (String origin : new String[]{"https://trusted.example", "https://outside.example"}) {
            var response = mvc.perform(options("/api/sync/state").header("Origin",origin)
                    .header("Access-Control-Request-Method","POST").header("Access-Control-Request-Headers","authorization"));
            if (origin.equals("https://trusted.example")) response.andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", origin));
            else response.andExpect(status().isForbidden());
        }
    }

    @Test
    void upgradeMapsExistingOwnersOnlyOnce() {
        var legacy = new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:legacy;DB_CLOSE_DELAY=-1","sa",""));
        legacy.execute("CREATE TABLE sys_user (id BIGINT PRIMARY KEY, username VARCHAR UNIQUE)");
        legacy.execute("CREATE TABLE user_wrong_word (username VARCHAR)");
        legacy.update("INSERT INTO sys_user VALUES (12,'alice')");
        legacy.update("INSERT INTO user_wrong_word VALUES ('alice'),('future')");
        var migration = new WrongWordOwnership(legacy);
        migration.afterPropertiesSet();
        legacy.update("INSERT INTO sys_user VALUES (13,'future')");
        migration.afterPropertiesSet();
        assertThat(legacy.queryForObject("SELECT user_id FROM user_wrong_word WHERE username='alice'",Long.class)).isEqualTo(12);
        assertThat(legacy.queryForObject("SELECT user_id FROM user_wrong_word WHERE username='future'",Long.class)).isNull();
    }
}
