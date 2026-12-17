package co.petspa.compartido.seguridad;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Un JWT bien firmado no basta: la cuenta debe seguir activa, con el mismo rol y la misma versión de sesión. Así, al
 * desactivar a un trabajador o cambiar la contraseña, las sesiones abiertas se cierran al instante y no a las 8 horas.
 * Cuesta una consulta por clave primaria en cada petición autenticada.
 */
@Component
class SesionVigente implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2TokenValidatorResult REVOCADA = OAuth2TokenValidatorResult.failure(
            new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "La sesión ya no es válida", null));

    private final JdbcTemplate jdbc;

    SesionVigente(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        // Los tokens emitidos antes de la V13 no traen versión: se piden de nuevo las credenciales una vez.
        if (!(jwt.getClaim(UsuarioActual.CLAIM_VERSION) instanceof Number version)) {
            return REVOCADA;
        }
        Integer vigentes = jdbc.queryForObject(
                "select count(*) from usuario where id = ? and rol = ? and sesion_version = ? and activo",
                Integer.class, Long.valueOf(jwt.getSubject()), jwt.getClaimAsString("rol"), version.intValue());
        return vigentes != null && vigentes == 1 ? OAuth2TokenValidatorResult.success() : REVOCADA;
    }
}
