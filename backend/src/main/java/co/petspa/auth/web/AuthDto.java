package co.petspa.auth.web;

import co.petspa.clientes.dominio.Cliente;
import co.petspa.compartido.seguridad.Rol;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

/** Cuerpos de petición y respuesta del módulo auth. */
public final class AuthDto {

    private static final String MSG_EMAIL = "Escribe un correo válido";
    private static final String MSG_PASSWORD = "La contraseña debe tener entre 8 y 72 caracteres";

    private AuthDto() {
    }

    public record RegistroPeticion(
            @NotBlank(message = "Escribe tu nombre") @Size(max = 120, message = "Máximo 120 caracteres") String nombre,
            @NotNull(message = Cliente.MSG_TELEFONO)
            @Pattern(regexp = Cliente.PATRON_TELEFONO, message = Cliente.MSG_TELEFONO) String telefono,
            @NotBlank(message = MSG_EMAIL) @Email(message = MSG_EMAIL)
            @Size(max = 160, message = "Máximo 160 caracteres") String email,
            @NotNull(message = MSG_PASSWORD) @Size(min = 8, max = 72, message = MSG_PASSWORD) String password,
            @NotNull(message = "Debes aceptar la política de tratamiento de datos")
            @AssertTrue(message = "Debes aceptar la política de tratamiento de datos") Boolean aceptaPolitica,
            boolean aceptaWhatsapp) {
    }

    public record LoginPeticion(
            @NotBlank(message = "Escribe tu correo") @Size(max = 160, message = MSG_EMAIL) String email,
            @NotBlank(message = "Escribe tu contraseña") @Size(max = 200, message = MSG_PASSWORD) String password) {
    }

    public record RecuperarPeticion(
            @NotBlank(message = MSG_EMAIL) @Email(message = MSG_EMAIL)
            @Size(max = 160, message = MSG_EMAIL) String email) {
    }

    public record RestablecerPeticion(
            @NotBlank(message = "Falta el token del enlace") @Size(max = 100, message = "Token no válido") String token,
            @NotNull(message = MSG_PASSWORD) @Size(min = 8, max = 72, message = MSG_PASSWORD) String nuevaPassword) {
    }

    /** {@code nombre} es nulo para el personal hasta que exista el perfil de groomer (Sprint 2). */
    public record UsuarioRespuesta(Long id, String email, Rol rol, String nombre) {
    }

    public record SesionRespuesta(String token, OffsetDateTime expiraEn, UsuarioRespuesta usuario) {
    }
}
