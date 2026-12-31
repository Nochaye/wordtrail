package com.wordtrail.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;

@Component
public class JwtTokenUtil {
    private static final String ISSUER = "wordtrail";
    private final JwtEncoder encoder;
    private final NimbusJwtDecoder decoder;
    private final long expireSeconds;

    public JwtTokenUtil(@Value("${wordtrail.jwt.secret}") String secret,
                        @Value("${wordtrail.jwt.expire-seconds}") long expireSeconds, Environment env) {
        byte[] key = secret.getBytes(StandardCharsets.UTF_8);
        if (env.acceptsProfiles(Profiles.of("demo"))) {
            if (env.acceptsProfiles(Profiles.of("mysql", "prod")) ||
                    !env.getProperty("spring.datasource.url", "").startsWith("jdbc:h2:mem:")) {
                throw new IllegalStateException("demo 仅支持独立的内存 H2，不能与 prod 或 mysql 同时启用");
            }
            // Demo sessions must never be valid on a real server.
            key = new byte[32];
            new SecureRandom().nextBytes(key);
        } else if (secret.isBlank() || key.length < 32) {
            throw new IllegalStateException("请设置至少 32 字节的随机 WORDTRAIL_JWT_SECRET");
        }
        if (expireSeconds <= 0) throw new IllegalStateException("JWT 有效期必须为正数");
        this.expireSeconds = expireSeconds;
        var signingKey = new SecretKeySpec(key, "HmacSHA256");
        encoder = new NimbusJwtEncoder(new ImmutableSecret<>(signingKey));
        decoder = NimbusJwtDecoder.withSecretKey(signingKey).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(jwt -> {
            Instant now = Instant.now();
            Object uid = jwt.getClaim("uid");
            if (ISSUER.equals(jwt.getClaimAsString("iss")) && jwt.getSubject() != null
                    && (uid instanceof Long || uid instanceof Integer) && ((Number) uid).longValue() > 0
                    && jwt.getExpiresAt() != null && jwt.getExpiresAt().isAfter(now)
                    && (jwt.getNotBefore() == null || !jwt.getNotBefore().isAfter(now))) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
        });
    }

    public JwtDecoder decoder() {
        return decoder;
    }

    public String generateToken(long userId, String username, String role) {
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().issuer(ISSUER).subject(username)
                .issuedAt(now).expiresAt(now.plusSeconds(expireSeconds))
                .claim("uid", userId).claim("role", role).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
