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
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Frena la fuerza bruta: N intentos por minuto, por IP y por ruta, en login y recuperación de contraseña.
 * El conteo vive en memoria porque la API corre en una sola instancia.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE) // después de la cadena de seguridad, para que la respuesta lleve CORS
class LimiteIntentosFiltro extends OncePerRequestFilter {

    private static final Set<String> RUTAS = Set.of("/api/v1/auth/login", "/api/v1/auth/recuperar");

    private final Cache<String, Bucket> cubetas = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofMinutes(5))
            .maximumSize(10_000)
            .build();
    private final RespuestaErrorSeguridad errores;
    private final int intentosPorMinuto;
    private final String cabeceraIp;

    LimiteIntentosFiltro(RespuestaErrorSeguridad errores,
            @Value("${petspa.limite-intentos.por-minuto}") int intentosPorMinuto,
            @Value("${petspa.limite-intentos.cabecera-ip}") String cabeceraIp) {
        this.errores = errores;
        this.intentosPorMinuto = intentosPorMinuto;
        this.cabeceraIp = cabeceraIp;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest peticion) {
        return !"POST".equals(peticion.getMethod()) || !RUTAS.contains(peticion.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        Bucket cubeta = cubetas.get(ip(peticion) + peticion.getRequestURI(), k -> nuevaCubeta());
        if (cubeta.tryConsume(1)) {
            cadena.doFilter(peticion, respuesta);
        } else {
            respuesta.setHeader("Retry-After", "60");
            errores.escribir(peticion, respuesta, CodigoError.DEMASIADOS_INTENTOS,
                    "Hiciste demasiados intentos. Espera un minuto y vuelve a intentarlo.");
        }
    }

    private Bucket nuevaCubeta() {
        return Bucket.builder()
                .addLimit(l -> l.capacity(intentosPorMinuto).refillGreedy(intentosPorMinuto, Duration.ofMinutes(1)))
                .build();
    }

    /** Detrás de un proxy, la IP real llega en una cabecera que el proxy sobrescribe (configurable por ambiente). */
    private String ip(HttpServletRequest peticion) {
        String deCabecera = cabeceraIp.isBlank() ? null : peticion.getHeader(cabeceraIp);
        if (StringUtils.hasText(deCabecera)) {
            // Con una lista («a, b, c») solo vale el último valor: es el que añadió el proxy de confianza.
            return deCabecera.substring(deCabecera.lastIndexOf(',') + 1).trim();
        }
        return peticion.getRemoteAddr();
    }
}
