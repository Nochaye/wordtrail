package com.wordtrail.job;

import com.wordtrail.service.WeeklyStudyMailService;
import org.quartz.DisallowConcurrentExecution;
import org.quartz.JobExecutionContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.quartz.QuartzJobBean;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
@DisallowConcurrentExecution
public class WeeklySummaryQuartzJob extends QuartzJobBean {

    private static final Logger log = LoggerFactory.getLogger(WeeklySummaryQuartzJob.class);

    private final JdbcTemplate jdbcTemplate;
    private final WeeklyStudyMailService weeklyStudyMailService;

    public WeeklySummaryQuartzJob(
            JdbcTemplate jdbcTemplate,
            WeeklyStudyMailService weeklyStudyMailService) {
        this.jdbcTemplate = jdbcTemplate;
        this.weeklyStudyMailService = weeklyStudyMailService;
    }

    @Override
    protected void executeInternal(JobExecutionContext context) {
        try {
            List<Map<String, Object>> topWrong = jdbcTemplate.queryForList(
                    "SELECT word, zh, SUM(wrong_count) AS total_wrong " +
                    "FROM user_wrong_word " +
                    "WHERE book_name LIKE '%一年级%' OR book_name LIKE '%二年级%' " +
                    "GROUP BY word, zh ORDER BY total_wrong DESC LIMIT 5");

            List<Map<String, Object>> topRank = jdbcTemplate.queryForList(
                    "SELECT name, score, platform, unit_label " +
                    "FROM game_leaderboard ORDER BY score DESC, created_at DESC LIMIT 3");

            String wrongSummary = topWrong.stream()
                    .map(r -> r.get("word") + "(" + r.get("zh") + ")x" + r.get("total_wrong"))
                    .collect(Collectors.joining(", "));
            String rankSummary = topRank.stream()
                    .map(r -> r.get("name") + "[" + r.get("platform") + "]:" + r.get("score") + "分")
                    .collect(Collectors.joining(", "));

            String content = String.format(
                    "【单词探险队·一二年级早教启蒙周报】高频易错词TOP5: [%s] | 跨端荣誉榜TOP3: [%s]",
                    wrongSummary.isEmpty() ? "暂无易错词" : wrongSummary,
                    rankSummary.isEmpty() ? "暂无榜单记录" : rankSummary);

            log.info("[Quartz Job Executed] {}", content);
            weeklyStudyMailService.sendWeeklySummary("单词探险队 - 一二年级高频错词与荣誉周报", content);
        } catch (Exception e) {
            log.warn("WeeklySummaryQuartzJob execution warning: {}", e.getMessage());
        }
    }
}
