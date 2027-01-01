package com.wordtrail.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class WeeklySummaryService {
    private final JdbcTemplate db;
    private final StudyLedger ledger;
    private final Map<String, Set<String>> earlyBooks = new HashMap<>();

    public WeeklySummaryService(JdbcTemplate db, StudyLedger ledger, QuizCatalog catalog) {
        this.db = db;
        this.ledger = ledger;
        // The first four full books in the SL series are grades 1 and 2, both terms.
        for (String id : List.of("sl-0-full", "sl-1-full", "sl-2-full", "sl-3-full")) {
            var book = catalog.data.units().get(id);
            earlyBooks.put(book.context().split(" · ", 2)[0], book.words().keySet());
        }
    }

    @Transactional(readOnly = true)
    public String generate(LocalDate monday, ZoneId zone) {
        Timestamp from = Timestamp.from(monday.atStartOfDay(zone).toInstant());
        Timestamp until = Timestamp.from(monday.plusWeeks(1).atStartOfDay(zone).toInstant());
        var counts = new HashMap<String, Long>();
        // One committed operation per idempotency key, including offline replays.
        db.query("SELECT request_json FROM study_operation WHERE kind='wrong' AND created_at>=? AND created_at<?",
                rs -> {
                    var body = ledger.decode(rs.getString(1));
                    for (Object item : (List<?>) body.get("words")) {
                        var row = (Map<?, ?>) item;
                        String sense = QuizCatalog.senseId((String) row.get("word"), (String) row.get("zh"));
                        String source = ((String) row.get("bookName")).strip();
                        if (earlyBooks.getOrDefault(source, Set.of()).contains(sense)) {
                            counts.merge(sense, 1L, Long::sum);
                        }
                    }
                }, from, until);
        var wrong = counts.entrySet().stream().sorted(Map.Entry.<String,Long>comparingByValue()
                        .reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(5).map(e -> e.getKey().replace('|', '（') + "）×" + e.getValue())
                .collect(Collectors.joining("、"));
        var ranked = db.query("SELECT name, score, platform FROM game_leaderboard " +
                        "WHERE verified=TRUE AND created_at>=? AND created_at<? " +
                        "ORDER BY score DESC, created_at DESC, id DESC LIMIT 3",
                (rs, i) -> rs.getString(1).replaceAll("[\\p{Cntrl}\\p{Zl}\\p{Zp}]", " ") +
                        " [" + rs.getString(3) + "] " + rs.getInt(2) + " 分", from, until);
        return monday + " 至 " + monday.plusDays(6) + "（" + zone + "，按服务端入账时间）\n" +
                "一二年级教材错词前 5（次数） " + (wrong.isEmpty() ? "暂无" : wrong) +
                "\n全站已核验云榜前 3（按上榜时间） " + (ranked.isEmpty() ? "暂无" : String.join("、", ranked));
    }
}
