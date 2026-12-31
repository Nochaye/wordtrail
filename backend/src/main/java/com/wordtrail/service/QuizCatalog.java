package com.wordtrail.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.*;

@Component
public class QuizCatalog {
    public record Unit(String label, String context, int count, Map<String, List<String>> words) {}
    public record Avatar(String id, String image, String rarity) {}
    public record Catalog(String version, Map<String, Unit> units, List<Avatar> avatars) {}

    public final Catalog data;
    public final Map<String, Set<String>> senses = new HashMap<>();
    public final Set<String> images = new HashSet<>();

    public QuizCatalog(ObjectMapper json) throws IOException {
        try (var input = new ClassPathResource("quiz-catalog.json").getInputStream()) {
            data = json.readValue(input, Catalog.class);
        }
        data.units.values().forEach(u -> u.words.forEach((id, paths) -> {
            senses.computeIfAbsent(id, k -> new HashSet<>()).addAll(paths);
            images.addAll(paths);
        }));
    }

    public Avatar avatar(String input) {
        String value = input.replace("star-owl", "moon-owl").replace("moon-cat", "star-cat");
        var matches = data.avatars.stream().filter(a -> a.id.equals(value) || a.image.equals(value)
                || (value.endsWith("...") && a.image.startsWith(value.substring(0, value.length() - 3)))).toList();
        return matches.size() == 1 ? matches.get(0) : data.avatars.get(0);
    }

    public List<Avatar> pool(String pool) {
        return data.avatars.stream().filter(a -> pool.equals(a.rarity)).toList();
    }

    public static String senseId(String word, String zh) {
        return word.strip().toLowerCase(Locale.ROOT) + "|" + zh.strip();
    }
}
