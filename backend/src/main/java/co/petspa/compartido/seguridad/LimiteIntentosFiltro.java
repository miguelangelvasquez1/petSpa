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
import java.util.List;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Frena la fuerza bruta y el registro masivo: N intentos por minuto y M por hora, por IP y por ruta, en las rutas
 * públicas de auth. La ruta se compara ya decodificada, igual que Spring: {@code /auth/logi%6e} también es el login.
 * El conteo vive en memoria porque la API corre en una sola instancia.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE) // después de la cadena de seguridad, para que la respuesta lleve CORS
class LimiteIntentosFiltro extends OncePerRequestFilter {

    private static final List<RequestMatcher> RUTAS = Stream.of("login", "registro", "recuperar", "restablecer")
            .<RequestMatcher>map(r -> PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/v1/auth/" + r))
            .toList();

    private final Cache<String, Bucket> cubetas = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofHours(1))
            .maximumSize(10_000)
            .build();
    private final RespuestaErrorSeguridad errores;
    private final int intentosPorMinuto;
    private final int intentosPorHora;
    private final String cabeceraIp;

    LimiteIntentosFiltro(RespuestaErrorSeguridad errores,
            @Value("${petspa.limite-intentos.por-minuto}") int intentosPorMinuto,
            @Value("${petspa.limite-intentos.por-hora}") int intentosPorHora,
            @Value("${petspa.limite-intentos.cabecera-ip}") String cabeceraIp) {
        this.errores = errores;
        this.intentosPorMinuto = intentosPorMinuto;
        this.intentosPorHora = intentosPorHora;
        this.cabeceraIp = cabeceraIp;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest peticion) {
        return ruta(peticion) < 0;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        Bucket cubeta = cubetas.get(ruta(peticion) + ":" + ip(peticion), k -> nuevaCubeta());
        if (cubeta.tryConsume(1)) {
            cadena.doFilter(peticion, respuesta);
        } else {
            respuesta.setHeader("Retry-After", "60");
            errores.escribir(peticion, respuesta, CodigoError.DEMASIADOS_INTENTOS,
                    "Hiciste demasiados intentos. Espera unos minutos y vuelve a intentarlo.");
        }
    }

    /** Posición en {@link #RUTAS}, o -1 si la petición no se limita. */
    private static int ruta(HttpServletRequest peticion) {
        for (int i = 0; i < RUTAS.size(); i++) {
            if (RUTAS.get(i).matches(peticion)) {
                return i;
            }
        }
        return -1;
    }

    private Bucket nuevaCubeta() {
        return Bucket.builder()
                .addLimit(l -> l.capacity(intentosPorMinuto).refillGreedy(intentosPorMinuto, Duration.ofMinutes(1)))
                .addLimit(l -> l.capacity(intentosPorHora).refillGreedy(intentosPorHora, Duration.ofHours(1)))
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
