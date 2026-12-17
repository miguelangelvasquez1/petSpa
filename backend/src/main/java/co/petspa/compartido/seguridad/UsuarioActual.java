package co.petspa.compartido.seguridad;

import org.springframework.security.oauth2.jwt.Jwt;

/** Identidad de quien hace la petición, tomada del JWT ya validado. */
public record UsuarioActual(Long id, Rol rol) {

    /** Versión de sesión con la que se emitió el token. */
    public static final String CLAIM_VERSION = "ver";

    public static UsuarioActual de(Jwt jwt) {
        return new UsuarioActual(Long.valueOf(jwt.getSubject()), Rol.valueOf(jwt.getClaimAsString("rol")));
    }

    public boolean esCliente() {
        return rol == Rol.CLIENTE;
    }
}
