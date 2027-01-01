package com.wordtrail;

import org.springframework.boot.test.context.SpringBootTest;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {
        "spring.datasource.url=${WORDTRAIL_TEST_URL:jdbc:h2:mem:regression;MODE=MySQL;DB_CLOSE_DELAY=-1}",
        "spring.datasource.driver-class-name=${WORDTRAIL_TEST_DRIVER:org.h2.Driver}",
        "spring.datasource.username=${WORDTRAIL_TEST_USER:sa}",
        "spring.datasource.password=${WORDTRAIL_TEST_PASSWORD:}",
        "spring.quartz.auto-startup=false", "wordtrail.redis.enabled=true", "spring.data.redis.port=1",
        "wordtrail.jwt.secret=regression-test-only-0123456789-abcdef",
        "wordtrail.cors.allowed-origins=https://trusted.example"
})
@interface RegressionContext {}
