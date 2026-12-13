package com.wordtrail.service;

import org.apache.commons.lang3.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class WeeklyStudyMailService {

    private static final Logger log = LoggerFactory.getLogger(WeeklyStudyMailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String smtpHost;
    private final String smtpFrom;
    private final String reportTo;
    private volatile String lastSummaryDigest = "尚未生成周报";

    public WeeklyStudyMailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.host:}") String smtpHost,
            @Value("${spring.mail.username:noreply@wordtrail.edu.cn}") String smtpFrom,
            @Value("${wordtrail.mail.report-to:teacher@wordtrail.edu.cn}") String reportTo) {
        this.mailSenderProvider = mailSenderProvider;
        this.smtpHost = smtpHost;
        this.smtpFrom = StringUtils.defaultIfBlank(smtpFrom, "noreply@wordtrail.edu.cn");
        this.reportTo = reportTo;
    }

    public void sendWeeklySummary(String subject, String reportContent) {
        this.lastSummaryDigest = Instant.now() + " | " + subject;
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (StringUtils.isBlank(smtpHost) || mailSender == null) {
            log.info("[JavaMail Dry-Run] SMTP未配置，安全演练输出周报 -> To: {} | Subject: {} | Body: {}",
                    reportTo, subject, reportContent);
            return;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(smtpFrom);
            msg.setTo(reportTo);
            msg.setSubject(subject);
            msg.setText(reportContent);
            mailSender.send(msg);
            log.info("[JavaMail Sent] 成功发送周报邮件至 {}", reportTo);
        } catch (Exception e) {
            log.warn("[JavaMail Fallback] 邮件发送异常，降级为本地日志归档: {}", e.getMessage());
        }
    }

    public String getLastSummaryDigest() {
        return lastSummaryDigest;
    }
}
