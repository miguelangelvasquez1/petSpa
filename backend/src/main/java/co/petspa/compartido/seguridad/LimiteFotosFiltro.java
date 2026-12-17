package co.petspa.compartido.seguridad;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.RespuestaErrorSeguridad;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Frena el abuso de las fotos de mascotas, por usuario autenticado (no por IP, que se comparte o se cambia):
 * las subidas gastan memoria, ancho de banda y cuota del almacenamiento; las lecturas descargan el archivo.
 * Las lecturas solo se limitan al rol CLIENTE; el personal consulta muchas fichas seguidas en la agenda.
 * El conteo vive en memoria porque la API corre en una sola instancia.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE) // después de la cadena de seguridad: ya hay usuario autenticado
class LimiteFotosFiltro extends OncePerRequestFilter {

    // Compara la ruta ya decodificada, igual que Spring: escribirla con %xx no evita el límite.
    private static final RequestMatcher FOTO = PathPatternRequestMatcher.withDefaults().matcher("/api/v1/mascotas/{id}/foto");

    private final Cache<String, Bucket> cubetas = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofHours(2))
            .maximumSize(10_000)
            .build();
    private final RespuestaErrorSeguridad errores;
    private final int subidasPorHora;
    private final int lecturasPorMinuto;

    LimiteFotosFiltro(RespuestaErrorSeguridad errores,
            @Value("${petspa.limite-uso.subidas-por-hora}") int subidasPorHora,
            @Value("${petspa.limite-uso.lecturas-por-minuto}") int lecturasPorMinuto) {
        this.errores = errores;
        this.subidasPorHora = subidasPorHora;
        this.lecturasPorMinuto = lecturasPorMinuto;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest peticion) {
        return !FOTO.matches(peticion)
                || !("PUT".equals(peticion.getMethod()) || "GET".equals(peticion.getMethod()) || "HEAD".equals(peticion.getMethod()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();
        if (!(autenticacion != null && autenticacion.getPrincipal() instanceof Jwt jwt)) {
            cadena.doFilter(peticion, respuesta);
            return;
        }
        boolean subida = "PUT".equals(peticion.getMethod());
        if (!subida && !"CLIENTE".equals(jwt.getClaimAsString("rol"))) {
            cadena.doFilter(peticion, respuesta);
            return;
        }
        Bucket cubeta = cubetas.get((subida ? "subida:" : "lectura:") + jwt.getSubject(),
                k -> subida ? cubeta(subidasPorHora, Duration.ofHours(1)) : cubeta(lecturasPorMinuto, Duration.ofMinutes(1)));
        if (cubeta.tryConsume(1)) {
            cadena.doFilter(peticion, respuesta);
        } else {
            respuesta.setHeader("Retry-After", subida ? "3600" : "60");
            errores.escribir(peticion, respuesta, CodigoError.DEMASIADOS_INTENTOS, subida
                    ? "Subiste demasiadas fotos seguidas. Inténtalo de nuevo más tarde."
                    : "Estás pidiendo las fotos muy rápido. Espera un minuto y vuelve a intentarlo.");
        }
    }

    private static Bucket cubeta(int capacidad, Duration periodo) {
        return Bucket.builder().addLimit(l -> l.capacity(capacidad).refillGreedy(capacidad, periodo)).build();
    }
}
