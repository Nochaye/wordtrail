package com.wordtrail.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentSkipListSet;

@Service
public class RedisLeaderboardCacheService {

    private static final Logger log = LoggerFactory.getLogger(RedisLeaderboardCacheService.class);
    private static final String ZSET_KEY = "wordtrail:leaderboard:zset";
    private static final String HASH_KEY = "wordtrail:leaderboard:entries";

    private record RankedKey(String id, int score, String createdAt) {}

    private static final Comparator<RankedKey> RANK_COMPARATOR = Comparator
            .comparingInt(RankedKey::score).reversed()
            .thenComparing(RankedKey::createdAt, Comparator.reverseOrder())
            .thenComparing(RankedKey::id);

    private final ObjectProvider<StringRedisTemplate> redisTemplateProvider;
    private final ObjectMapper objectMapper;
    private final boolean redisEnabled;

    private final ConcurrentSkipListSet<RankedKey> memorySortedSet =
            new ConcurrentSkipListSet<>(RANK_COMPARATOR);
    private final ConcurrentHashMap<String, Map<String, Object>> memoryStore =
            new ConcurrentHashMap<>();

    public RedisLeaderboardCacheService(
            ObjectProvider<StringRedisTemplate> redisTemplateProvider,
            ObjectMapper objectMapper,
            @Value("${wordtrail.redis.enabled:false}") boolean redisEnabled) {
        this.redisTemplateProvider = redisTemplateProvider;
        this.objectMapper = objectMapper;
        this.redisEnabled = redisEnabled;
    }

    public boolean isRedisEnabled() {
        return redisEnabled;
    }

    public void cacheEntry(Map<String, Object> entry) {
        String id = String.valueOf(entry.get("id"));
        int score = ((Number) entry.getOrDefault("score", 0)).intValue();
        String createdAt = String.valueOf(entry.getOrDefault("createdAt", ""));

        memoryStore.put(id, entry);
        memorySortedSet.removeIf(k -> k.id().equals(id));
        memorySortedSet.add(new RankedKey(id, score, createdAt));

        if (redisEnabled) {
            try {
                StringRedisTemplate redis = redisTemplateProvider.getIfAvailable();
                if (redis != null) {
                    redis.opsForZSet().add(ZSET_KEY, id, score);
                    redis.opsForHash().put(HASH_KEY, id, objectMapper.writeValueAsString(entry));
                }
            } catch (Exception e) {
                log.warn("Redis ZSet write fallback to memory cache: {}", e.getMessage());
            }
        }
    }

    public List<Map<String, Object>> getTopCached(int limit) {
        if (redisEnabled) {
            try {
                StringRedisTemplate redis = redisTemplateProvider.getIfAvailable();
                if (redis != null) {
                    Set<String> ids = redis.opsForZSet().reverseRange(ZSET_KEY, 0, Math.max(0, limit - 1));
                    if (ids != null && !ids.isEmpty()) {
                        List<Map<String, Object>> list = new ArrayList<>();
                        for (String id : ids) {
                            Object json = redis.opsForHash().get(HASH_KEY, id);
                            if (json != null) {
                                list.add(objectMapper.readValue(String.valueOf(json), new TypeReference<>() {}));
                            }
                        }
                        if (!list.isEmpty()) {
                            return list;
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("Redis ZSet read fallback to memory cache: {}", e.getMessage());
            }
        }

        List<Map<String, Object>> fallback = new ArrayList<>();
        for (RankedKey key : memorySortedSet) {
            Map<String, Object> item = memoryStore.get(key.id());
            if (item != null) {
                fallback.add(item);
                if (fallback.size() >= limit) {
                    break;
                }
            }
        }
        return fallback;
    }
}
