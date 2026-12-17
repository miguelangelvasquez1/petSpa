package co.petspa.auth.servicio;

import co.petspa.auth.dominio.TokenRecuperacion;
import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.repositorio.TokenRecuperacionRepositorio;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Recuperación de contraseña con un token de un solo uso que vence en 30 minutos (ADR-6). */
@Service
public class RecuperacionServicio {

    static final Duration VIGENCIA = Duration.ofMinutes(30);
    /** Tiempo mínimo entre dos correos de recuperación para la misma cuenta. */
    static final Duration ESPERA = Duration.ofMinutes(1);

    record EnlaceSolicitado(String email, String token) {
    }

    private final SecureRandom azar = new SecureRandom();
    private final UsuarioRepositorio usuarios;
    private final TokenRecuperacionRepositorio tokens;
    private final CifradorPassword cifrador;
    private final LimiteCuenta limite;
    private final ApplicationEventPublisher eventos;

    RecuperacionServicio(UsuarioRepositorio usuarios, TokenRecuperacionRepositorio tokens, CifradorPassword cifrador,
            LimiteCuenta limite, ApplicationEventPublisher eventos) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.cifrador = cifrador;
        this.limite = limite;
        this.eventos = eventos;
    }

    @Transactional
    public void solicitar(String email) {
        OffsetDateTime ahora = OffsetDateTime.now();
        // Enfriamiento por cuenta: no se manda otro correo si ya se pidió uno hace poco (el enlace anterior sigue
        // sirviendo). La respuesta es la misma, para no revelar qué correos tienen cuenta.
        usuarios.findByEmail(Usuario.normalizarEmail(email)).filter(Usuario::isActivo)
                .filter(u -> !tokens.existsByUsuarioIdAndCreadoEnAfter(u.getId(), ahora.minus(ESPERA))).ifPresent(usuario -> {
            tokens.invalidarVigentes(usuario.getId(), ahora);
            String token = nuevoToken();
            tokens.save(new TokenRecuperacion(usuario.getId(), hash(token), ahora.plus(VIGENCIA)));
            eventos.publishEvent(new EnlaceSolicitado(usuario.getEmail(), token));
        });
    }

    @Transactional
    public void restablecer(String token, String nuevaPassword) {
        String nuevoHash = cifrador.cifrar(nuevaPassword);
        String tokenHash = hash(token);
        if (tokens.consumir(tokenHash, OffsetDateTime.now()) == 0) {
            throw new ErrorNegocio(CodigoError.TOKEN_INVALIDO,
                    "El enlace ya se usó o venció. Pide uno nuevo para cambiar tu contraseña.");
        }
        Long usuarioId = tokens.findByTokenHash(tokenHash).orElseThrow().getUsuarioId();
        Usuario usuario = usuarios.findById(usuarioId).orElseThrow();
        usuario.cambiarPassword(nuevoHash); // también cierra las sesiones abiertas
        limite.reiniciar(usuario.getEmail());
    }

    private String nuevoToken() {
        byte[] bytes = new byte[32];
        azar.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String token) {
        try {
            byte[] resumen = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(resumen);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
