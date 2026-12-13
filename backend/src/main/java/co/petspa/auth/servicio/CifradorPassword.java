package co.petspa.auth.servicio;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.nio.charset.StandardCharsets;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class CifradorPassword {

    private static final int MAXIMO_BYTES_BCRYPT = 72;

    private final PasswordEncoder codificador;

    CifradorPassword(PasswordEncoder codificador) {
        this.codificador = codificador;
    }

    /** BCrypt admite 72 bytes, y las tildes o la ñ ocupan dos: por eso no basta con contar caracteres. */
    String cifrar(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > MAXIMO_BYTES_BCRYPT) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La contraseña es muy larga. Usa una más corta.");
        }
        return codificador.encode(password);
    }

    boolean coincide(String password, String hash) {
        return codificador.matches(password, hash);
    }
}
