package co.petspa.auth.web;

import co.petspa.auth.servicio.AuthServicio;
import co.petspa.auth.servicio.RecuperacionServicio;
import co.petspa.auth.web.AuthDto.LoginPeticion;
import co.petspa.auth.web.AuthDto.RecuperarPeticion;
import co.petspa.auth.web.AuthDto.RegistroPeticion;
import co.petspa.auth.web.AuthDto.RestablecerPeticion;
import co.petspa.auth.web.AuthDto.SesionRespuesta;
import co.petspa.auth.web.AuthDto.UsuarioRespuesta;
import co.petspa.compartido.seguridad.SesionVigente;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
class AuthControlador {

    private final AuthServicio auth;
    private final RecuperacionServicio recuperacion;
    private final SesionVigente sesiones;

    AuthControlador(AuthServicio auth, RecuperacionServicio recuperacion, SesionVigente sesiones) {
        this.auth = auth;
        this.recuperacion = recuperacion;
        this.sesiones = sesiones;
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    SesionRespuesta registrar(@Valid @RequestBody RegistroPeticion peticion) {
        return auth.registrar(peticion);
    }

    @PostMapping("/login")
    SesionRespuesta iniciarSesion(@Valid @RequestBody LoginPeticion peticion) {
        return auth.iniciarSesion(peticion);
    }

    /** Siempre responde 204, exista o no el correo, para no revelar quién tiene cuenta. */
    @PostMapping("/recuperar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void recuperar(@Valid @RequestBody RecuperarPeticion peticion) {
        recuperacion.solicitar(peticion.email());
    }

    @PostMapping("/restablecer")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void restablecer(@Valid @RequestBody RestablecerPeticion peticion) {
        recuperacion.restablecer(peticion.token(), peticion.nuevaPassword());
    }

    /** Anula el token en el servidor: aunque alguien lo haya copiado, ya no sirve. */
    @PostMapping("/cerrar-sesion")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cerrarSesion(@AuthenticationPrincipal Jwt jwt) {
        sesiones.cerrar(jwt);
    }

    @GetMapping("/yo")
    UsuarioRespuesta yo(@AuthenticationPrincipal Jwt jwt) {
        return auth.usuario(UsuarioActual.de(jwt));
    }
}
