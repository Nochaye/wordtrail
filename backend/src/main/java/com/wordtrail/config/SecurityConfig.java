package com.wordtrail.config;

import com.wordtrail.security.StudyUser;
import com.wordtrail.security.JwtTokenUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new Pbkdf2PasswordEncoder("", 16, 600_000,
                Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtTokenUtil tokens, JdbcTemplate jdbc)
            throws Exception {
        http.cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/leaderboard", "/api/sync/round").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/leaderboard", "/api/stats/overview",
                                "/api/custom-words").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/custom-words").hasAnyRole("TEACHER", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/stats/export").hasAnyRole("TEACHER", "ADMIN")
                        .requestMatchers("/api/stats/admin", "/actuator", "/actuator/**").hasRole("ADMIN")
                        .requestMatchers("/api/sync/state", "/api/wrong-words", "/api/wrong-words/**")
                            .authenticated()
                        .anyRequest().denyAll())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.decoder(tokens.decoder())
                        .jwtAuthenticationConverter(token -> {
                            // Resolve the current role and canonical username, even for a previously issued token.
                            long uid = ((Number) token.getClaim("uid")).longValue();
                            return jdbc.query("SELECT username, role FROM sys_user WHERE id = ?", rs -> {
                                if (!rs.next() || !rs.getString("username").equals(token.getSubject())) {
                                    throw new InvalidBearerTokenException("账号已失效");
                                }
                                StudyUser user = new StudyUser(uid, token.getSubject());
                                return UsernamePasswordAuthenticationToken.authenticated(user, null,
                                        List.of(new SimpleGrantedAuthority("ROLE_" + rs.getString("role"))));
                            }, uid);
                        })));
        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${wordtrail.cors.allowed-origins}") List<String> origins) {
        if (origins.stream().anyMatch(origin -> origin.contains("*"))) {
            throw new IllegalStateException("CORS 仅允许指定来源");
        }
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        config.setExposedHeaders(List.of("Content-Disposition"));
        config.setAllowCredentials(false);
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }
}
