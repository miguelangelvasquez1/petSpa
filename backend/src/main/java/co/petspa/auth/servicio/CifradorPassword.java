package co.petspa.auth.servicio;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class CifradorPassword {

    private static final int MAXIMO_BYTES_BCRYPT = 72;
    private static final int MINIMO_CARACTERES_DISTINTOS = 4;

    /** Las primeras que prueba cualquier atacante, de 8 caracteres o más (las más cortas ya no se admiten). */
    private static final Set<String> MUY_COMUNES = Set.of("12345678", "123456789", "1234567890", "87654321",
            "987654321", "0987654321", "0123456789", "123123123", "password", "password1", "password12", "password123",
            "passw0rd", "p@ssw0rd", "contraseña", "contraseña1", "contraseña123", "contrasena", "contrasena1",
            "contrasena123", "qwertyui", "qwertyuiop", "qwerty123", "qwerty12", "asdfghjk", "asdfghjkl", "1q2w3e4r",
            "1q2w3e4r5t", "1qaz2wsx", "abcd1234", "abc12345", "abcdefgh", "a1b2c3d4", "iloveyou", "teamo123",
            "colombia", "colombia1", "colombia123", "colombia2026", "colombia2027", "bogota123", "millonarios",
            "nacional", "admin123", "admin1234", "administrador", "mascota123", "peluqueria", "veterinaria",
            "bienvenido", "bienvenido1", "princesa", "estrella", "mariposa", "sunshine", "football", "baseball",
            "superman", "letmein1", "welcome1");

    private final PasswordEncoder codificador;
    private final String hashSenuelo;

    CifradorPassword(PasswordEncoder codificador) {
        this.codificador = codificador;
        this.hashSenuelo = codificador.encode("cuenta inexistente");
    }

    /** BCrypt admite 72 bytes, y las tildes o la ñ ocupan dos: por eso no basta con contar caracteres. */
    String cifrar(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > MAXIMO_BYTES_BCRYPT) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La contraseña es muy larga. Usa una más corta.");
        }
        if (MUY_COMUNES.contains(password.strip().toLowerCase(Locale.ROOT))
                || password.chars().distinct().count() < MINIMO_CARACTERES_DISTINTOS) {
            throw new ErrorNegocio(CodigoError.VALIDACION,
                    "Esa contraseña es muy fácil de adivinar. Elige otra, por ejemplo una frase corta.");
        }
        return codificador.encode(password);
    }

    boolean coincide(String password, String hash) {
        return codificador.matches(password, hash);
    }

    /** Gasta el mismo tiempo que una comprobación real, para que la demora no revele si el correo tiene cuenta. */
    void simularComprobacion(String password) {
        codificador.matches(password, hashSenuelo);
    }
}
