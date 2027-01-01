package com.wordtrail.job;

import com.wordtrail.service.WeeklyStudyMailService;
import org.quartz.DisallowConcurrentExecution;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.springframework.scheduling.quartz.QuartzJobBean;

@DisallowConcurrentExecution
public class WeeklySummaryQuartzJob extends QuartzJobBean {
    private final WeeklyStudyMailService mail;

    public WeeklySummaryQuartzJob(WeeklyStudyMailService mail) {
        this.mail = mail;
    }

    @Override
    protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
        try {
            mail.run(context.getScheduledFireTime().toInstant());
        } catch (RuntimeException ex) {
            // SMTP exceptions may include addresses. Only expose the failure category to Quartz.
            throw new JobExecutionException("Weekly summary failed: " + ex.getClass().getSimpleName());
        }
    }
}
