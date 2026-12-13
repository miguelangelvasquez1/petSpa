package co.petspa.compartido.seguridad;

import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.OPTIONS;
import static org.springframework.http.HttpMethod.PATCH;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

@DisplayName("CP-5: cada rol solo accede a sus opciones y recursos")
class AccesoPorRolTest extends PruebaIntegracion {

    private record Ruta(HttpMethod metodo, String url) {
    }

    @Test
    @DisplayName("Sin token se recibe 401")
    void sinToken() throws Exception {
        for (Ruta r : List.of(new Ruta(GET, "/auth/yo"), new Ruta(GET, "/mascotas"), new Ruta(GET, "/clientes"),
                new Ruta(GET, "/clientes/yo"), new Ruta(POST, "/servicios"), new Ruta(GET, "/parametros"),
                new Ruta(GET, "/reportes/citas"))) {
            enviar(request(r.metodo(), "/api/v1" + r.url()), null)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.codigo").value("NO_AUTENTICADO"));
        }
    }

    @Test
    @DisplayName("Un token alterado se rechaza con 401")
    void tokenAlterado() throws Exception {
        enviar(request(GET, "/api/v1/auth/yo"), registrarCliente().token() + "x").andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un CLIENTE recibe 403 en las opciones del personal")
    void cliente() throws Exception {
        prohibidas(registrarCliente().token(), List.of(new Ruta(POST, "/servicios"), new Ruta(PUT, "/servicios/1"),
                new Ruta(PATCH, "/servicios/1/estado"), new Ruta(GET, "/servicios?incluirInactivos=true"),
                new Ruta(GET, "/clientes"), new Ruta(POST, "/clientes"), new Ruta(GET, "/clientes/1"),
                new Ruta(GET, "/parametros"), new Ruta(GET, "/reportes/citas")));
    }

    @Test
    @DisplayName("Un GROOMER recibe 403 en las opciones del administrador")
    void groomer() throws Exception {
        prohibidas(tokenGroomer(), List.of(new Ruta(POST, "/servicios"), new Ruta(PUT, "/servicios/1"),
                new Ruta(PATCH, "/servicios/1/estado"), new Ruta(GET, "/servicios?incluirInactivos=true"),
                new Ruta(PUT, "/parametros"), new Ruta(GET, "/reportes/citas"), new Ruta(GET, "/clientes/yo")));
    }

    @Test
    @DisplayName("CORS solo acepta el dominio del frontend")
    void cors() throws Exception {
        enviar(request(OPTIONS, "/api/v1/auth/login").header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "POST"), null)
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
        enviar(request(OPTIONS, "/api/v1/auth/login").header("Origin", "https://otro.example")
                .header("Access-Control-Request-Method", "POST"), null)
                .andExpect(status().isForbidden());
    }

    private void prohibidas(String token, List<Ruta> rutas) throws Exception {
        for (Ruta r : rutas) {
            enviar(request(r.metodo(), "/api/v1" + r.url()), token)
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.codigo").value("SIN_PERMISO"));
        }
    }
}
