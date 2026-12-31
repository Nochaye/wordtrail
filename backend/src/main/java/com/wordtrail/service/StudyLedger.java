package com.wordtrail.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wordtrail.security.StudyUser;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.function.Supplier;

@Component
@Transactional(propagation = Propagation.MANDATORY)
public class StudyLedger {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public StudyLedger(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    // The account exists even when neither a balance nor a wrong-word row exists yet.
    public void lock(StudyUser user) {
        jdbc.queryForObject("SELECT id FROM sys_user WHERE id=? FOR UPDATE", Long.class, user.id());
    }

    public Map<String, Object> once(StudyUser user, String kind, Map<String, Object> request,
                                    Supplier<Map<String, Object>> apply) {
        String id = text(request, "operationId", 64);
        require(id.matches("[a-z0-9-]{8,64}"));
        if (request.containsKey("platform")) require(Set.of("WEB", "ANDROID", "MINIPROGRAM").contains(text(request, "platform", 16)));
        lock(user);
        var previous = jdbc.queryForList("SELECT kind,request_json,receipt_json FROM study_operation " +
                "WHERE user_id=? AND operation_id=?", user.id(), id);
        if (!previous.isEmpty()) {
            var row = previous.get(0);
            if (!kind.equals(row.get("kind")) || !decode(row.get("request_json")).equals(request)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "该操作编号已用于其他请求");
            }
            return decode(row.get("receipt_json"));
        }
        var receipt = apply.get();
        jdbc.update("INSERT INTO study_operation (user_id,operation_id,kind,request_json,receipt_json) VALUES (?,?,?,?,?)",
                user.id(), id, kind, encode(request), encode(receipt));
        return receipt;
    }

    public Map<String, Object> decode(Object value) {
        try {
            return json.readValue((String) value, new TypeReference<>() {});
        } catch (JsonProcessingException e) { throw new IllegalStateException("Invalid stored state", e); }
    }

    public String encode(Object value) {
        try { return json.writeValueAsString(value); }
        catch (JsonProcessingException e) { throw new IllegalArgumentException(e); }
    }

    static String text(Map<?, ?> map, String key, int limit) {
        Object raw = map.get(key);
        require(raw instanceof String s && !s.isBlank() && s.length() <= limit);
        return ((String) raw).strip();
    }

    static void require(boolean condition) {
        if (!condition) throw new IllegalArgumentException();
    }
}
