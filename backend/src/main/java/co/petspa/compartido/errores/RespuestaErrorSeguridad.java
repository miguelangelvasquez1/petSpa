package co.petspa.compartido.errores;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Errores que ocurren en los filtros, antes de llegar a un controlador, con el mismo formato que el resto. */
@Component
public class RespuestaErrorSeguridad implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final JsonMapper json;

    RespuestaErrorSeguridad(JsonMapper json) {
        this.json = json;
    }

    @Override
    public void commence(HttpServletRequest peticion, HttpServletResponse respuesta, AuthenticationException e)
            throws IOException {
        escribir(peticion, respuesta, CodigoError.NO_AUTENTICADO, "Inicia sesión para continuar.");
    }

    @Override
    public void handle(HttpServletRequest peticion, HttpServletResponse respuesta, AccessDeniedException e)
            throws IOException {
        escribir(peticion, respuesta, CodigoError.SIN_PERMISO, "Tu cuenta no tiene acceso a esta opción.");
    }

    public void escribir(HttpServletRequest peticion, HttpServletResponse respuesta, CodigoError codigo,
            String detalle) throws IOException {
        ProblemDetail problema = Problemas.crear(codigo, detalle);
        problema.setInstance(URI.create(peticion.getRequestURI()));
        respuesta.setStatus(codigo.estado().value());
        respuesta.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        respuesta.setCharacterEncoding(StandardCharsets.UTF_8.name());
        json.writeValue(respuesta.getOutputStream(), problema);
    }
}
