package com.wordtrail.config;

import com.wordtrail.job.WeeklySummaryQuartzJob;
import org.quartz.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import java.time.ZoneId;
import java.util.Date;
import java.util.TimeZone;

@Configuration
public class QuartzConfig {
    public static final TriggerKey TRIGGER = new TriggerKey("WeeklySummaryQuartzTrigger", "wordtrail-edu");

    @Bean
    public ZoneId reportZone(@Value("${wordtrail.report.zone:Asia/Shanghai}") String zone) {
        return ZoneId.of(zone);
    }

    @Bean
    public JobDetail weeklySummaryJobDetail() {
        return JobBuilder.newJob(WeeklySummaryQuartzJob.class)
                .withIdentity("WeeklySummaryQuartzJob", "wordtrail-edu")
                .withDescription("上周一二年级教材错词与全站已核验云榜")
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger weeklySummaryJobTrigger(JobDetail weeklySummaryJobDetail, ZoneId zone, Environment env) {
        var builder = TriggerBuilder.newTrigger().forJob(weeklySummaryJobDetail).withIdentity(TRIGGER);
        if (env.matchesProfiles("demo & !mysql & !prod")) {
            return builder.startAt(new Date(System.currentTimeMillis() + 8000L))
                    .withSchedule(SimpleScheduleBuilder.simpleSchedule().withIntervalInHours(6).repeatForever()).build();
        }
        return builder.withSchedule(CronScheduleBuilder.cronSchedule("0 0 8 ? * MON")
                .inTimeZone(TimeZone.getTimeZone(zone)).withMisfireHandlingInstructionFireAndProceed()).build();
    }

    public static String status(Scheduler scheduler) {
        try {
            if (scheduler.isShutdown()) return "SHUTDOWN";
            if (!scheduler.isStarted()) return "STOPPED";
            if (scheduler.isInStandbyMode()) return "STANDBY";
            var state = scheduler.getTriggerState(TRIGGER);
            return state == Trigger.TriggerState.NORMAL ? "ACTIVE" : state.name();
        } catch (SchedulerException unavailable) {
            return "UNKNOWN";
        }
    }
}
