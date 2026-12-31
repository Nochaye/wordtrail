package com.wordtrail.controller;

import com.wordtrail.aop.OperLog;
import com.wordtrail.service.AuthSyncService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthSyncService authSyncService;

    public AuthController(AuthSyncService authSyncService) {
        this.authSyncService = authSyncService;
    }

    @PostMapping("/login")
    @OperLog(module = "认证安全模块", action = "用户登录与JWT签发")
    public Map<String, Object> login(@RequestBody(required = false) Map<String, Object> body) {
        return authSyncService.login(body != null ? body : Map.of());
    }

    @PostMapping("/register")
    @OperLog(module = "认证安全模块", action = "注册学生账号")
    public Map<String, Object> register(@RequestBody(required = false) Map<String, Object> body) {
        return authSyncService.register(body != null ? body : Map.of());
    }
}
