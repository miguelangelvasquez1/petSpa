package co.petspa.compartido.seguridad;

import java.sql.Timestamp;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Un JWT bien firmado no basta: la cuenta debe seguir activa, con el mismo rol y la misma versión de sesión, y el token no
 * puede estar cerrado. Así, al desactivar a un trabajador, cambiar la contraseña o cerrar sesión, el token deja de servir
 * al instante y no cuando vence (hasta 30 días). Cuesta una consulta por clave primaria en cada petición autenticada.
 */
@Component
public class SesionVigente implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2TokenValidatorResult REVOCADA = OAuth2TokenValidatorResult.failure(
            new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "La sesión ya no es válida", null));

    private final JdbcTemplate jdbc;

    SesionVigente(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt jwt) {
        // Los tokens anteriores a la V13 no traen versión y los anteriores a la V15 no traen identificador: se piden de
        // nuevo las credenciales una vez.
        if (!(jwt.getClaim(UsuarioActual.CLAIM_VERSION) instanceof Number version) || jwt.getId() == null) {
            return REVOCADA;
        }
        Integer vigentes = jdbc.queryForObject("""
                select count(*) from usuario where id = ? and rol = ? and sesion_version = ? and activo
                and not exists (select 1 from sesion_cerrada where jti = ?)""",
                Integer.class, Long.valueOf(jwt.getSubject()), jwt.getClaimAsString("rol"), version.intValue(),
                UUID.fromString(jwt.getId()));
        return vigentes != null && vigentes == 1 ? OAuth2TokenValidatorResult.success() : REVOCADA;
    }

    /** Anula solo este token; las sesiones de otros dispositivos siguen abiertas. De paso borra los que ya vencieron. */
    public void cerrar(Jwt jwt) {
        jdbc.update("delete from sesion_cerrada where expira_en < now()");
        jdbc.update("insert into sesion_cerrada (jti, expira_en) values (?, ?) on conflict (jti) do nothing",
                UUID.fromString(jwt.getId()), Timestamp.from(jwt.getExpiresAt()));
    }
}
