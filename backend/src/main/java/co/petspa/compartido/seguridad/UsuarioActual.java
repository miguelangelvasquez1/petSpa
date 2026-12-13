package co.petspa.compartido.seguridad;

import org.springframework.security.oauth2.jwt.Jwt;

/** Identidad de quien hace la petición, tomada del JWT ya validado. */
public record UsuarioActual(Long id, Rol rol) {

    public static UsuarioActual de(Jwt jwt) {
        return new UsuarioActual(Long.valueOf(jwt.getSubject()), Rol.valueOf(jwt.getClaimAsString("rol")));
    }

    public boolean esCliente() {
        return rol == Rol.CLIENTE;
    }
}
