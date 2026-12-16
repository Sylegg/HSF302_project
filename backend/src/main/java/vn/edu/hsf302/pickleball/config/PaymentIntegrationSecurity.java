package vn.edu.hsf302.pickleball.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Provider callbacks arrive without a session or CSRF token. This chain matches only the callback path and runs
 * before the application chain; the controller trusts nothing but the provider signature.
 */
@Configuration
class PaymentIntegrationSecurity {
    @Bean
    @Order(1)
    SecurityFilterChain paymentCallbackSecurity(HttpSecurity http) throws Exception {
        return http
                .securityMatcher("/api/v1/integrations/payments/*/callback", "/api/payments/zalopay/callback")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .build();
    }
}
