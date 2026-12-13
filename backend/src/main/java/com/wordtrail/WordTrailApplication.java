package com.wordtrail;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class WordTrailApplication {

    public static void main(String[] args) {
        SpringApplication.run(WordTrailApplication.class, args);
    }
}
