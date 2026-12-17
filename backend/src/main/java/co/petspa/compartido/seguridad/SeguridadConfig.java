package co.petspa.compartido.seguridad;

import co.petspa.compartido.errores.RespuestaErrorSeguridad;
import jakarta.servlet.DispatcherType;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ContentSecurityPolicyHeaderWriter;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Reglas de acceso por rol (REQ-9, REQ-16). La propiedad de los recursos (un cliente solo ve lo suyo)
 * se valida en los servicios y responde 404 para no revelar que el recurso existe.
 */
@Configuration
class SeguridadConfig {

    private static final String API = "/api/v1";

    @Bean
    SecurityFilterChain cadenaDeSeguridad(HttpSecurity http, RespuestaErrorSeguridad errores) throws Exception {
        String cliente = Rol.CLIENTE.name();
        String groomer = Rol.GROOMER.name();
        String admin = Rol.ADMIN.name();
        return http
                .csrf(csrf -> csrf.disable()) // API stateless con JWT, sin cookies de sesión
                .cors(Customizer.withDefaults())
                .headers(h -> h
                        .referrerPolicy(r -> r.policy(ReferrerPolicy.NO_REFERRER))
                        // Solo la API: Swagger (staging y local) sí necesita cargar sus scripts.
                        .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                                PathPatternRequestMatcher.withDefaults().matcher("/api/**"),
                                new ContentSecurityPolicyHeaderWriter("default-src 'none'; frame-ancestors 'none'"))))
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/actuator/health", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
                        .permitAll()
                        .requestMatchers(HttpMethod.POST, API + "/auth/registro", API + "/auth/login",
                                API + "/auth/recuperar", API + "/auth/restablecer")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, API + "/servicios").permitAll()
                        .requestMatchers(HttpMethod.GET, API + "/condiciones").permitAll() // la usa la página pública de términos
                        .requestMatchers(API + "/servicios/**").hasRole(admin)
                        .requestMatchers(API + "/clientes/yo").hasRole(cliente)
                        .requestMatchers(API + "/clientes/**").hasAnyRole(groomer, admin)
                        .requestMatchers(HttpMethod.GET, API + "/sedes").authenticated()
                        .requestMatchers(API + "/sedes/**").hasRole(admin)
                        .requestMatchers(HttpMethod.GET, API + "/groomers", API + "/ausencias").hasAnyRole(groomer, admin)
                        .requestMatchers(API + "/groomers/**", API + "/asignaciones/**", API + "/ausencias/**")
                        .hasRole(admin)
                        .requestMatchers(HttpMethod.GET, API + "/parametros/**").hasAnyRole(groomer, admin)
                        .requestMatchers(API + "/parametros/**", API + "/reportes/**", API + "/plantillas/**",
                                API + "/notificaciones/canal").hasRole(admin)
                        // Agenda, ficha y avisos llevan alertas internas y datos de contacto: solo personal (Ley 1581)
                        .requestMatchers(API + "/agenda", API + "/citas/buscar", API + "/citas/*/ficha",
                                API + "/citas/*/transiciones", API + "/citas/*/notificaciones",
                                API + "/citas/pendientes-recoger", API + "/citas/sin-cupo", API + "/citas/*/clientes-a-avisar",
                                API + "/citas/*/avisar-agendados", API + "/retrasos/**", API + "/mascotas/*/historial",
                                API + "/mascotas/*/observaciones", API + "/mascotas/*/alertas",
                                API + "/notificaciones/**").hasAnyRole(groomer, admin)
                        // Sin JWT: el cron se autentica con X-Cron-Token y Meta firma el webhook (X-Hub-Signature-256)
                        .requestMatchers(API + "/internal/**", API + "/webhooks/**").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(rs -> rs
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(convertidorDeRoles()))
                        .authenticationEntryPoint(errores)
                        .accessDeniedHandler(errores))
                .exceptionHandling(e -> e.authenticationEntryPoint(errores).accessDeniedHandler(errores))
                .build();
    }

    private static JwtAuthenticationConverter convertidorDeRoles() {
        JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
        roles.setAuthoritiesClaimName("rol");
        roles.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter convertidor = new JwtAuthenticationConverter();
        convertidor.setJwtGrantedAuthoritiesConverter(roles);
        return convertidor;
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${petspa.cors.origenes-permitidos}") List<String> origenes) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(origenes);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        cors.setExposedHeaders(List.of("Location"));
        cors.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource fuente = new UrlBasedCorsConfigurationSource();
        fuente.registerCorsConfiguration("/api/**", cors);
        return fuente;
    }
}
