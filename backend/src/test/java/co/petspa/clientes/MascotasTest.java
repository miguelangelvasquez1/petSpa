package co.petspa.clientes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

@DisplayName("HU-2: registrar mis mascotas")
class MascotasTest extends PruebaIntegracion {

    private static final String RUTA = "/api/v1/mascotas";
    private static final String MAX = """
            {"nombre": "Max", "raza": "French poodle", "tamano": "PEQUENO", "fechaNacimiento": "2023-12-01",
             "temperamento": "TIMIDO", "notas": "Alérgico al champú de avena"}""";
    private static final byte[] JPG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

    @Test
    @DisplayName("La mascota registrada aparece en mi lista")
    void registrar() throws Exception {
        String token = registrarCliente().token();
        crearYDevolverId(RUTA, token, MAX);
        enviar(get(RUTA), token)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre").value("Max"))
                .andExpect(jsonPath("$[0].fechaNacimiento").value("2023-12-01"))
                .andExpect(jsonPath("$[0].notas").value("Alérgico al champú de avena"))
                .andExpect(jsonPath("$[0].temperamento").value("TIMIDO"));
    }

    @Test
    @DisplayName("CP-6: sin nombre, raza o tamaño indica cada campo que falta")
    void camposObligatorios() throws Exception {
        enviar(post(RUTA), registrarCliente().token(), "{\"nombre\": \" \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores[*].campo").value(containsInAnyOrder("nombre", "raza", "tamano")));
    }

    @Test
    @DisplayName("Un tamaño que no existe responde 400")
    void tamanoInvalido() throws Exception {
        enviar(post(RUTA), registrarCliente().token(), MAX.replace("PEQUENO", "ENORME"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    @Test
    @DisplayName("Acepta los tamaños MINI y GIGANTE (V11)")
    void tamanosNuevos() throws Exception {
        String token = registrarCliente().token();
        for (String tamano : new String[] {"MINI", "GIGANTE"}) {
            enviar(post(RUTA), token, MAX.replace("PEQUENO", tamano)).andExpect(status().isCreated())
                    .andExpect(jsonPath("$.tamano").value(tamano));
        }
    }

    @Test
    @DisplayName("CP-5: la mascota de otro cliente responde 404 en todas las operaciones")
    void mascotaAjena() throws Exception {
        String dueno = registrarCliente().token();
        String otro = registrarCliente().token();
        long id = crearYDevolverId(RUTA, dueno, MAX);
        subir(id, "foto", JPG, dueno).andExpect(status().isNoContent());

        enviar(get(RUTA + "/" + id), otro).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.codigo").value("NO_ENCONTRADO"));
        enviar(put(RUTA + "/" + id), otro, MAX).andExpect(status().isNotFound());
        enviar(delete(RUTA + "/" + id), otro).andExpect(status().isNotFound());
        enviar(get(RUTA + "/" + id + "/foto"), otro).andExpect(status().isNotFound());
        subir(id, "foto", JPG, otro).andExpect(status().isNotFound());
        enviar(get(RUTA + "/" + id), dueno).andExpect(status().isOk());
    }

    @Test
    @DisplayName("Un cliente no puede crear ni listar mascotas a nombre de otro con clienteId")
    void clienteIdSeIgnoraParaClientes() throws Exception {
        String victima = registrarCliente().token();
        String otro = registrarCliente().token();
        long id = crearYDevolverId(RUTA, victima, MAX);
        long clienteVictima = bd.queryForObject("select cliente_id from mascota where id = ?", Long.class, id);

        crearYDevolverId(RUTA, otro, MAX.replace("{\"nombre\": \"Max\"",
                "{\"clienteId\": " + clienteVictima + ", \"nombre\": \"Intrusa\""));
        enviar(get(RUTA), victima).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre").value("Max"));
        enviar(get(RUTA + "?clienteId=" + clienteVictima), otro).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre").value("Intrusa"));
    }

    @Test
    @DisplayName("Ley 1581: las alertas internas llegan al personal y nunca al cliente")
    void alertasInternas() throws Exception {
        String dueno = registrarCliente().token();
        long id = crearYDevolverId(RUTA, dueno, MAX);
        bd.update("update mascota set agresiva = true, no_admitir = true where id = ?", id);

        enviar(get(RUTA + "/" + id), tokenGroomer())
                .andExpect(jsonPath("$.agresiva").value(true))
                .andExpect(jsonPath("$.noAdmitir").value(true));
        for (String ruta : new String[] {RUTA + "/" + id, RUTA}) {
            enviar(get(ruta), dueno).andExpect(status().isOk())
                    .andExpect(jsonPath("$..agresiva").isEmpty())
                    .andExpect(jsonPath("$..noAdmitir").isEmpty());
        }
        enviar(put(RUTA + "/" + id), dueno, MAX).andExpect(status().isOk())
                .andExpect(jsonPath("$.agresiva").doesNotExist());
    }

    @Test
    @DisplayName("Editar cambia los datos y eliminar la oculta sin borrarla")
    void editarYEliminar() throws Exception {
        String token = registrarCliente().token();
        long id = crearYDevolverId(RUTA, token, MAX);
        enviar(put(RUTA + "/" + id), token, MAX.replace("PEQUENO", "MEDIANO"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tamano").value("MEDIANO"));
        enviar(delete(RUTA + "/" + id), token).andExpect(status().isNoContent());
        enviar(get(RUTA), token).andExpect(jsonPath("$", hasSize(0)));
        enviar(get(RUTA + "/" + id), token).andExpect(status().isNotFound());
        assertThat(bd.queryForObject("select activa from mascota where id = ?", Boolean.class, id)).isFalse();
    }

    @Test
    @DisplayName("La foto de la mascota se sube y se ve en la ficha; se puede reemplazar")
    void foto() throws Exception {
        String token = registrarCliente().token();
        long id = crearYDevolverId(RUTA, token, MAX);
        enviar(get(RUTA + "/" + id + "/foto"), token).andExpect(status().isNotFound());

        subir(id, "foto", JPG, token).andExpect(status().isNoContent());
        enviar(get(RUTA + "/" + id), token).andExpect(jsonPath("$.tieneFoto").value(true));
        enviar(get(RUTA + "/" + id + "/foto"), token).andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg")).andExpect(content().bytes(JPG));

        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 9};
        subir(id, "foto", png, token).andExpect(status().isNoContent());
        enviar(get(RUTA + "/" + id + "/foto"), token).andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(png));
    }

    @Test
    @DisplayName("Un archivo que no es imagen se rechaza aunque diga que es JPG")
    void archivoFalso() throws Exception {
        String token = registrarCliente().token();
        long id = crearYDevolverId(RUTA, token, MAX);
        subir(id, "foto", "<script>".getBytes(), token).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    @Test
    @DisplayName("Un cliente no puede tener más de 10 mascotas; al eliminar una vuelve a haber cupo")
    void limiteDeMascotas() throws Exception {
        String token = registrarCliente().token();
        long primera = crearYDevolverId(RUTA, token, MAX);
        for (int i = 1; i < 10; i++) {
            crearYDevolverId(RUTA, token, MAX);
        }
        enviar(post(RUTA), token, MAX).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("LIMITE_ALCANZADO"));

        enviar(delete(RUTA + "/" + primera), token).andExpect(status().isNoContent());
        crearYDevolverId(RUTA, token, MAX);
    }

    @Test
    @DisplayName("Un cliente no puede tener fotos de más de 3 mascotas; reemplazar una no cuenta y eliminar libera el cupo")
    void limiteDeFotos() throws Exception {
        String token = registrarCliente().token();
        long[] ids = new long[4];
        for (int i = 0; i < ids.length; i++) {
            ids[i] = crearYDevolverId(RUTA, token, MAX);
        }
        for (int i = 0; i < 3; i++) {
            subir(ids[i], "foto", JPG, token).andExpect(status().isNoContent());
        }
        subir(ids[3], "foto", JPG, token).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("LIMITE_ALCANZADO"));
        enviar(get(RUTA + "/" + ids[3]), token).andExpect(jsonPath("$.tieneFoto").value(false));

        subir(ids[0], "foto", JPG, token).andExpect(status().isNoContent());

        enviar(delete(RUTA + "/" + ids[1]), token).andExpect(status().isNoContent());
        subir(ids[3], "foto", JPG, token).andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("La foto se entrega con ETag y responde 304 si no cambió")
    void fotoConEtag() throws Exception {
        String token = registrarCliente().token();
        long id = crearYDevolverId(RUTA, token, MAX);
        subir(id, "foto", JPG, token).andExpect(status().isNoContent());

        String etag = enviar(get(RUTA + "/" + id + "/foto"), token).andExpect(status().isOk())
                .andReturn().getResponse().getHeader("ETag");
        assertThat(etag).isNotBlank();
        enviar(get(RUTA + "/" + id + "/foto").header("If-None-Match", etag), token)
                .andExpect(status().isNotModified());

        subir(id, "foto", JPG, token).andExpect(status().isNoContent());
        enviar(get(RUTA + "/" + id + "/foto").header("If-None-Match", etag), token)
                .andExpect(status().isOk());
    }

    private ResultActions subir(long id, String cual, byte[] contenido, String token) throws Exception {
        return mvc.perform(multipart(HttpMethod.PUT, RUTA + "/" + id + "/" + cual)
                .file(new MockMultipartFile("archivo", "foto.jpg", "image/jpeg", contenido))
                .header("Authorization", "Bearer " + token));
    }
}
