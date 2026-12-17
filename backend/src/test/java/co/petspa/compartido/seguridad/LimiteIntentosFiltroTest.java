package co.petspa.compartido.seguridad;

import static org.assertj.core.api.Assertions.assertThat;

import co.petspa.PruebaIntegracion;
import co.petspa.compartido.errores.RespuestaErrorSeguridad;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class LimiteIntentosFiltroTest extends PruebaIntegracion {

    @Autowired
    private RespuestaErrorSeguridad errores;

    @Test
    @DisplayName("El sexto intento en un minuto desde la misma IP responde 429; otra IP no se ve afectada")
    void limitaPorIp() throws Exception {
        LimiteIntentosFiltro filtro = new LimiteIntentosFiltro(errores, 5, 30, "X-Ip-Real");
        for (int i = 0; i < 5; i++) {
            assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.1")).isEqualTo(200);
        }
        assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.1")).isEqualTo(429);
        assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.2")).isEqualTo(200);
        assertThat(estado(filtro, "/api/v1/auth/registro", "10.0.0.1")).isEqualTo(200);
    }

    @Test
    @DisplayName("Registro y restablecer también se limitan, y escribir la ruta codificada no evita el límite")
    void rutasCodificadas() throws Exception {
        LimiteIntentosFiltro filtro = new LimiteIntentosFiltro(errores, 1, 30, "X-Ip-Real");
        assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.1")).isEqualTo(200);
        assertThat(estado(filtro, "/api/v1/auth/logi%6e", "10.0.0.1")).isEqualTo(429);
        for (String ruta : new String[] {"registro", "recuperar", "restablecer"}) {
            assertThat(estado(filtro, "/api/v1/auth/" + ruta, "10.0.0.1")).isEqualTo(200);
            assertThat(estado(filtro, "/api/v1/auth/" + ruta, "10.0.0.1")).isEqualTo(429);
        }
    }

    @Test
    @DisplayName("Además del límite por minuto hay uno por hora")
    void limitaPorHora() throws Exception {
        LimiteIntentosFiltro filtro = new LimiteIntentosFiltro(errores, 100, 3, "X-Ip-Real");
        for (int i = 0; i < 3; i++) {
            assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.1")).isEqualTo(200);
        }
        assertThat(estado(filtro, "/api/v1/auth/login", "10.0.0.1")).isEqualTo(429);
    }

    @Test
    @DisplayName("Con una lista en la cabecera de IP solo cuenta el último valor, que es el del proxy")
    void ignoraIpsFalsificadas() throws Exception {
        LimiteIntentosFiltro filtro = new LimiteIntentosFiltro(errores, 2, 30, "X-Ip-Real");
        assertThat(estado(filtro, "/api/v1/auth/login", "1.1.1.1, 10.0.0.9")).isEqualTo(200);
        assertThat(estado(filtro, "/api/v1/auth/login", "2.2.2.2, 10.0.0.9")).isEqualTo(200);
        assertThat(estado(filtro, "/api/v1/auth/login", "3.3.3.3, 10.0.0.9")).isEqualTo(429);
    }

    private static int estado(LimiteIntentosFiltro filtro, String ruta, String ip) throws Exception {
        MockHttpServletRequest peticion = new MockHttpServletRequest("POST", ruta);
        peticion.addHeader("X-Ip-Real", ip);
        MockHttpServletResponse respuesta = new MockHttpServletResponse();
        filtro.doFilter(peticion, respuesta, new MockFilterChain());
        return respuesta.getStatus();
    }
}
