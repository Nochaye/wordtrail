package com.wordtrail;

import com.wordtrail.config.QuartzConfig;
import com.wordtrail.security.StudyUser;
import com.wordtrail.service.*;
import org.junit.jupiter.api.Test;
import org.quartz.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.*;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@RegressionContext
class WeeklySummaryTest {
    @Autowired JdbcTemplate db;
    @Autowired WrongWordService words;
    @Autowired WeeklySummaryService summaries;
    @Autowired StatsOverviewService stats;
    @Autowired Trigger trigger;
    @Autowired ZoneId zone;

    @Test
    void serverTimestampAndJavaInstantAgree() {
        // Both values come from the same database clock, independent of host clock skew.
        String url = System.getenv().getOrDefault("WORDTRAIL_TEST_URL", "jdbc:h2:");
        String epoch = url.startsWith("jdbc:mysql:") ? "UNIX_TIMESTAMP()"
                : "DATEDIFF('SECOND', TIMESTAMP WITH TIME ZONE '1970-01-01 00:00:00+00', CURRENT_TIMESTAMP)";
        var delta = db.queryForObject("SELECT CURRENT_TIMESTAMP, " + epoch,
                (rs, i) -> rs.getTimestamp(1).toInstant().getEpochSecond() - rs.getLong(2));
        assertThat(delta).isZero();
    }

    @Test
    @Transactional
    void usesAcceptedEventsAndVerifiedSubmissionsInTheLocalHalfOpenWeek() {
        db.update("INSERT INTO sys_user(username,password_hash,nickname) VALUES ('week','x','test')");
        var u = new StudyUser(db.queryForObject("SELECT id FROM sys_user WHERE username='week'", Long.class), "week");
        var monday = LocalDate.of(2025, 12, 29);
        var start = monday.atStartOfDay(zone).toInstant();
        var end = monday.plusWeeks(1).atStartOfDay(zone).toInstant();
        var instants = List.of(start.minusSeconds(1), start, end.minusSeconds(1), end, start);
        for (int i=0; i<instants.size(); i++) {
            String id = "wrong-week-" + i;
            var row = Map.of("word","book","zh","书","unitName","U1","bookName",i==4 ? "伪一年级" : "一年级上册");
            var batch = Map.<String,Object>of("operationId",id,"words",List.of(row));
            words.recordBatch(u,batch);
            words.recordBatch(u,batch);
            Timestamp at = Timestamp.from(instants.get(i));
            db.update("UPDATE study_operation SET created_at=? WHERE user_id=? AND operation_id=?", at,u.id(),id);
            db.update("INSERT INTO game_leaderboard(entry_code,name,unit_label,full_context,verified,created_at,score)" +
                    " VALUES (?,?,'U1','Test',?,?,?)",id,"student"+i,i!=4,at,10+i);
        }
        var content = summaries.generate(monday,zone);
        assertThat(content).contains("2025-12-29 至 2026-01-04","book（书）×2","student1","student2")
                .doesNotContain("student0","student3","student4");
        assertThat(content.indexOf("student2")).isLessThan(content.indexOf("student1"));
        assertThat(summaries.generate(monday.minusWeeks(2),zone)).contains("暂无");
    }

    @Test
    void oneDurableClaimAcrossSchedulersAndRestarts() throws Exception {
        var sender = mock(JavaMailSender.class);
        var first = mail(sender, summaries, "fake");
        var second = mail(sender, summaries, "fake");
        var fire = Instant.parse("2024-01-08T00:00:00Z");
        var a = java.util.concurrent.CompletableFuture.runAsync(() -> first.run(fire));
        var b = java.util.concurrent.CompletableFuture.runAsync(() -> second.run(fire));
        a.get(); b.get();
        mail(sender, summaries, "fake").run(fire.plusSeconds(60));
        verify(sender,times(1)).send(any(SimpleMailMessage.class));
        assertThat(status("2024-01-01")).isEqualTo("SENT");
    }

    @Test
    void dryRunGenerationAndDeliveryFailuresAreDistinct() {
        var sender = mock(JavaMailSender.class);
        mail(sender,summaries,"").run(Instant.parse("2024-01-15T00:00:00Z"));
        assertThat(status("2024-01-08")).isEqualTo("DRY_RUN");
        verifyNoInteractions(sender);
        doThrow(new MailSendException("offline")).when(sender).send(any(SimpleMailMessage.class));
        assertThatThrownBy(() -> mail(sender,summaries,"fake").run(Instant.parse("2024-01-22T00:00:00Z")))
                .isInstanceOf(MailSendException.class);
        assertThat(status("2024-01-15")).isEqualTo("SEND_FAILED");
        var broken = mock(WeeklySummaryService.class);
        when(broken.generate(any(),any())).thenThrow(new IllegalStateException());
        assertThatThrownBy(() -> mail(sender,broken,"fake").run(Instant.parse("2024-01-29T00:00:00Z")))
                .isInstanceOf(IllegalStateException.class);
        assertThat(status("2024-01-22")).isEqualTo("GENERATION_FAILED");
    }

    @Test
    void scheduleAndAdminReflectActualRuntime() throws Exception {
        assertThat(trigger).isInstanceOf(CronTrigger.class);
        assertThat(((CronTrigger)trigger).getCronExpression()).isEqualTo("0 0 8 ? * MON");
        assertThat(((CronTrigger)trigger).getTimeZone().toZoneId()).isEqualTo(zone);
        assertThat(stats.getOverview()).containsEntry("quartzStatus","STOPPED").containsEntry("cacheMode","DATABASE");
        var scheduler = mock(Scheduler.class);
        when(scheduler.isStarted()).thenReturn(true);
        when(scheduler.getTriggerState(QuartzConfig.TRIGGER)).thenReturn(Trigger.TriggerState.PAUSED, Trigger.TriggerState.NORMAL);
        assertThat(QuartzConfig.status(scheduler)).isEqualTo("PAUSED");
        assertThat(QuartzConfig.status(scheduler)).isEqualTo("ACTIVE");
        when(scheduler.isInStandbyMode()).thenReturn(true);
        assertThat(QuartzConfig.status(scheduler)).isEqualTo("STANDBY");
    }

    private WeeklyStudyMailService mail(JavaMailSender sender, WeeklySummaryService service, String host) {
        var beans = new DefaultListableBeanFactory();
        beans.registerSingleton("sender", sender);
        return new WeeklyStudyMailService(db,service,zone,beans.getBeanProvider(JavaMailSender.class),
                host,"test@example.invalid","recipient@example.invalid");
    }

    private String status(String day) {
        return db.queryForObject("SELECT status FROM weekly_summary WHERE week_start=?",String.class,LocalDate.parse(day));
    }
}
