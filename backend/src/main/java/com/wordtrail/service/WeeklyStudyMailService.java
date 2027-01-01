package com.wordtrail.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;

@Service
public class WeeklyStudyMailService {
    private static final Logger log = LoggerFactory.getLogger(WeeklyStudyMailService.class);
    private final JdbcTemplate db;
    private final WeeklySummaryService summaries;
    private final ZoneId zone;
    private final ObjectProvider<JavaMailSender> senders;
    private final String host;
    private final String from;
    private final String to;

    public WeeklyStudyMailService(JdbcTemplate db, WeeklySummaryService summaries, ZoneId zone,
            ObjectProvider<JavaMailSender> senders, @Value("${spring.mail.host:}") String host,
            @Value("${spring.mail.username:}") String from, @Value("${wordtrail.mail.report-to:}") String to) {
        this.db = db;
        this.summaries = summaries;
        this.zone = zone;
        this.senders = senders;
        this.host = host;
        this.from = from;
        this.to = to;
    }

    // Commit the claim BEFORE contacting SMTP. An interrupted send must be checked manually.
    public void run(Instant fireTime) {
        var monday = fireTime.atZone(zone).toLocalDate()
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);
        try {
            db.update("INSERT INTO weekly_summary(week_start,zone_id,status) VALUES (?,?,'GENERATING')",
                    monday, zone.getId());
        } catch (DuplicateKeyException alreadyClaimed) {
            return;
        }

        String content;
        try {
            content = summaries.generate(monday, zone);
        } catch (RuntimeException ex) {
            update(monday, "GENERATION_FAILED");
            throw ex;
        }
        if (host.isBlank() || to.isBlank()) {
            update(monday, "DRY_RUN");
            return;
        }

        update(monday, "SENDING");
        try {
            var msg = new SimpleMailMessage();
            msg.setFrom(from.isBlank() ? "noreply@wordtrail.edu.cn" : from);
            msg.setTo(to);
            msg.setSubject("单词探险队 · 学习周报 " + monday);
            msg.setText(content);
            senders.getObject().send(msg);
        } catch (RuntimeException ex) {
            update(monday, "SEND_FAILED");
            throw ex;
        }
        update(monday, "SENT");
    }

    private void update(LocalDate start, String status) {
        db.update("UPDATE weekly_summary SET status=?, updated_at=CURRENT_TIMESTAMP WHERE week_start=?", status, start);
        log.info("Weekly summary week={} zone={} status={}", start, zone, status);
    }

    public String getLastSummaryDigest() {
        return db.query("SELECT week_start,zone_id,status,updated_at FROM weekly_summary ORDER BY week_start DESC LIMIT 1",
                rs -> rs.next() ? rs.getString(1) + " " + rs.getString(2) + " | " + rs.getString(3)
                        + " | " + rs.getTimestamp(4).toInstant() : "尚未生成周报");
    }
}
