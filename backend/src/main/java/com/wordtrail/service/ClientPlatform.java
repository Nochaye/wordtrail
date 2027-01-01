package com.wordtrail.service;

import java.util.Locale;
import java.util.Map;

enum ClientPlatform {
    WEB, ANDROID, MINIPROGRAM;

    // Authentication still accepts historical device descriptions. Ledger writes stay strict.
    static ClientPlatform legacy(String value) {
        String upper = value.strip().toUpperCase(Locale.ROOT);
        if (upper.contains("ANDROID") || upper.contains("APP")) return ANDROID;
        if (upper.contains("MINI") || upper.contains("WX") || upper.contains("WECHAT")) return MINIPROGRAM;
        return WEB;
    }

    static String required(Map<String, Object> body) {
        return valueOf(StudyLedger.text(body, "platform", 16)).name();
    }
}
