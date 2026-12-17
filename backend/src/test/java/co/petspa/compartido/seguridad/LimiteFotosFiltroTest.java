package co.petspa.compartido.seguridad;

import static org.assertj.core.api.Assertions.assertThat;

import co.petspa.PruebaIntegracion;
import co.petspa.compartido.errores.RespuestaErrorSeguridad;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class LimiteFotosFiltroTest extends PruebaIntegracion {

    @Autowired
    private RespuestaErrorSeguridad errores;

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Las subidas se limitan por usuario; otro usuario y otras rutas no se ven afectados")
    void limitaSubidasPorUsuario() throws Exception {
        LimiteFotosFiltro filtro = new LimiteFotosFiltro(errores, 2, 60);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/1/foto", "7", "CLIENTE")).isEqualTo(200);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/2/foto", "7", "CLIENTE")).isEqualTo(200);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/1/foto", "7", "CLIENTE")).isEqualTo(429);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/1/fot%6f", "7", "CLIENTE")).isEqualTo(429);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/1/foto", "8", "CLIENTE")).isEqualTo(200);
        assertThat(estado(filtro, "PUT", "/api/v1/mascotas/1", "7", "CLIENTE")).isEqualTo(200);
    }

    @Test
    @DisplayName("Las lecturas se limitan al cliente y no al personal")
    void limitaLecturasDelCliente() throws Exception {
        LimiteFotosFiltro filtro = new LimiteFotosFiltro(errores, 10, 2);
        for (int i = 0; i < 2; i++) {
            assertThat(estado(filtro, "GET", "/api/v1/mascotas/1/foto", "7", "CLIENTE")).isEqualTo(200);
        }
        assertThat(estado(filtro, "GET", "/api/v1/mascotas/1/foto", "7", "CLIENTE")).isEqualTo(429);
        for (int i = 0; i < 5; i++) {
            assertThat(estado(filtro, "GET", "/api/v1/mascotas/1/foto", "9", "GROOMER")).isEqualTo(200);
        }
    }

    private static int estado(LimiteFotosFiltro filtro, String metodo, String ruta, String usuario, String rol)
            throws Exception {
        Jwt jwt = Jwt.withTokenValue("t").header("alg", "none").subject(usuario).claim("rol", rol).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
        MockHttpServletResponse respuesta = new MockHttpServletResponse();
        filtro.doFilter(new MockHttpServletRequest(metodo, ruta), respuesta, new MockFilterChain());
        return respuesta.getStatus();
    }
}
