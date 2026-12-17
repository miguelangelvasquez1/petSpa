package co.petspa.auth.servicio;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bucket;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Tope de contraseñas erradas por cuenta, para los ataques repartidos entre muchas IP (el límite por IP está en
 * {@code LimiteIntentosFiltro}). Cuenta igual exista o no el correo, para no revelar quién tiene cuenta. Ingresar bien o
 * restablecer la contraseña lo pone en cero. Vive en memoria porque la API corre en una sola instancia.
 */
@Component
class LimiteCuenta {

    private final Cache<String, Bucket> cubetas = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofHours(1))
            .maximumSize(10_000)
            .build();
    private final int fallosPorHora;

    LimiteCuenta(@Value("${petspa.limite-intentos.fallos-por-cuenta-hora}") int fallosPorHora) {
        this.fallosPorHora = fallosPorHora;
    }

    /** Descuenta antes de comprobar la contraseña: así las peticiones simultáneas tampoco se pasan del tope. */
    void registrarIntento(String email) {
        Bucket cubeta = cubetas.get(email, k -> Bucket.builder()
                .addLimit(l -> l.capacity(fallosPorHora).refillGreedy(fallosPorHora, Duration.ofHours(1))).build());
        if (!cubeta.tryConsume(1)) {
            throw new ErrorNegocio(CodigoError.DEMASIADOS_INTENTOS,
                    "Hubo demasiados intentos con este correo. Espera unos minutos o recupera tu contraseña.");
        }
    }

    void reiniciar(String email) {
        cubetas.invalidate(email);
    }
}
