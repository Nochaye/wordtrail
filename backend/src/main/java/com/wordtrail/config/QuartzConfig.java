package com.wordtrail.config;

import com.wordtrail.job.WeeklySummaryQuartzJob;
import org.quartz.JobBuilder;
import org.quartz.JobDetail;
import org.quartz.SimpleScheduleBuilder;
import org.quartz.Trigger;
import org.quartz.TriggerBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Date;

@Configuration
public class QuartzConfig {

    @Bean
    public JobDetail weeklySummaryJobDetail() {
        return JobBuilder.newJob(WeeklySummaryQuartzJob.class)
                .withIdentity("WeeklySummaryQuartzJob", "wordtrail-edu")
                .withDescription("汇总一二年级高频易错单词与三端闯关排行榜周报")
                .storeDurably()
                .build();
    }

    @Bean
    public Trigger weeklySummaryJobTrigger(JobDetail weeklySummaryJobDetail) {
        // 启动后延迟8秒自动执行一次周报汇总演示，随后每6小时定时触发
        Date firstRun = new Date(System.currentTimeMillis() + 8000L);
        return TriggerBuilder.newTrigger()
                .forJob(weeklySummaryJobDetail)
                .withIdentity("WeeklySummaryQuartzTrigger", "wordtrail-edu")
                .startAt(firstRun)
                .withSchedule(SimpleScheduleBuilder.simpleSchedule()
                        .withIntervalInHours(6)
                        .repeatForever())
                .build();
    }
}
