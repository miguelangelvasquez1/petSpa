package co.petspa.compartido.archivos;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Supabase Storage: peticiones que se envían (contra un servidor de mentira)")
class AlmacenamientoSupabaseTest {

    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2};

    private final List<String> peticiones = new ArrayList<>();
    private HttpServer servidor;

    @BeforeEach
    void iniciar() throws Exception {
        servidor = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        servidor.createContext("/", http -> {
            http.getRequestBody().readAllBytes();
            peticiones.add("%s %s %s %s %s".formatted(http.getRequestMethod(), http.getRequestURI(),
                    http.getRequestHeaders().getFirst("apikey"), http.getRequestHeaders().getFirst("Authorization"),
                    http.getRequestHeaders().getFirst("Content-Type")));
            http.sendResponseHeaders(200, JPG.length);
            http.getResponseBody().write(JPG);
            http.close();
        });
        servidor.start();
    }

    @AfterEach
    void detener() {
        servidor.stop(0);
    }

    @Test
    @DisplayName("Detecta un bucket público")
    void detectaBucketPublico() {
        servidor.createContext("/storage/v1/bucket/abierto", http -> responder(http, "{\"id\":\"abierto\",\"public\":true}"));
        servidor.createContext("/storage/v1/bucket/privado", http -> responder(http, "{\"id\":\"privado\",\"public\":false}"));
        String url = "http://localhost:" + servidor.getAddress().getPort();

        assertThat(new AlmacenamientoSupabase(url, "clave", "abierto").esPublico()).isTrue();
        assertThat(new AlmacenamientoSupabase(url, "clave", "privado").esPublico()).isFalse();
    }

    private static void responder(HttpExchange http, String json) throws IOException {
        byte[] cuerpo = json.getBytes(StandardCharsets.UTF_8);
        http.getResponseHeaders().add("Content-Type", "application/json");
        http.sendResponseHeaders(200, cuerpo.length);
        http.getResponseBody().write(cuerpo);
        http.close();
    }

    @Test
    void guardaLeeYElimina() {
        AlmacenamientoSupabase almacen = new AlmacenamientoSupabase(
                "http://localhost:" + servidor.getAddress().getPort(), "clave", "privado");

        almacen.guardar("mascotas/1/foto.jpg", Imagen.de(JPG));
        assertThat(almacen.leer("mascotas/1/foto.jpg")).isEqualTo(JPG);
        almacen.eliminar("mascotas/1/foto.jpg");

        assertThat(peticiones).containsExactly(
                "POST /storage/v1/object/privado/mascotas/1/foto.jpg clave Bearer clave image/jpeg",
                "GET /storage/v1/object/authenticated/privado/mascotas/1/foto.jpg clave Bearer clave null",
                "DELETE /storage/v1/object/privado/mascotas/1/foto.jpg clave Bearer clave null");
    }
}
