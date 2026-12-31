package com.wordtrail.security;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.Map;

public record StudyUser(long id, String username) implements Principal {
    @Override
    public String getName() {
        return username;
    }

    // Older clients sometimes include the current username. It never selects the target account.
    public void checkOwner(Map<String, ?> fields) {
        if ((fields.containsKey("username") && !username.equals(fields.get("username")))
                || (fields.containsKey("userId") && !Long.toString(id).equals(String.valueOf(fields.get("userId"))))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "不能访问其他账号的记录");
        }
    }
}
