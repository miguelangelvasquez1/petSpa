package co.petspa.citas;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

@DisplayName("HU-10, HU-13, HU-18 y HU-19: historial, observaciones, alertas internas y recogidas pendientes")
class HistorialYAlertasTest extends EscenarioCitas {

    @Test
    @DisplayName("HU-18 escenario 1 y HU-10: la observación de un servicio atendido queda en el historial, de la cita más reciente a la más antigua")
    void observacionesEnElHistorial() throws Exception {
        long primera = atendida(a("08:00"));
        long segunda = reservarId(tokenTrabajador, a("10:00"));
        observar(tokenTrabajador, "{\"texto\": \"Se asusta con el secador\", \"citaId\": %d}".formatted(segunda))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.codigo").value("CONFLICTO"));
        observar(tokenTrabajador, "{\"texto\": \"Se asusta con el secador\", \"citaId\": %d}".formatted(primera))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.autor").value("Ana"))
                .andExpect(jsonPath("$.fecha", notNullValue()));
        observar(tokenTrabajador, "{\"texto\": \"Prefiere bozal suave\"}").andExpect(status().isCreated());
        observar(tokenTrabajador, "{\"texto\": \"   \"}").andExpect(status().isBadRequest());

        cambiar(segunda, "RECIBIDA");
        historial(tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$.citas", hasSize(2)))
                .andExpect(jsonPath("$.citas[0].id").value(segunda))
                .andExpect(jsonPath("$.citas[1].id").value(primera))
                .andExpect(jsonPath("$.citas[1].estado").value("ENTREGADA"))
                .andExpect(jsonPath("$.citas[1].groomer.nombre").value("Ana"))
                .andExpect(jsonPath("$.citas[1].observaciones[0].texto").value("Se asusta con el secador"))
                .andExpect(jsonPath("$.observacionesGenerales[0].texto").value("Prefiere bozal suave"));
    }

    @Test
    @DisplayName("HU-18 escenarios 2 y 3: las alertas quedan con fecha y autor, y el cliente no las ve en ningún momento")
    void alertasConFechaYAutor() throws Exception {
        enviar(patch("/api/v1/mascotas/" + mascota + "/alertas"), tokenTrabajador, "{\"agresiva\": true}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.agresiva").value(true))
                .andExpect(jsonPath("$.noAdmitir").value(false));
        long clienteId = bd.queryForObject("select cliente_id from mascota where id = ?", Long.class, mascota);
        enviar(patch("/api/v1/clientes/" + clienteId + "/alertas"), admin, "{\"propietarioComplicado\": true}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.propietarioComplicado").value(true));
        // Repetir el mismo valor no deja otro registro.
        enviar(patch("/api/v1/mascotas/" + mascota + "/alertas"), tokenTrabajador, "{\"agresiva\": true}")
                .andExpect(status().isOk());

        historial(tokenTrabajador).andExpect(jsonPath("$.cambiosAlerta", hasSize(2)))
                .andExpect(jsonPath("$.cambiosAlerta[0].alerta").value("PROPIETARIO_COMPLICADO"))
                .andExpect(jsonPath("$.cambiosAlerta[0].autor").value("admin@petspa.local"))
                .andExpect(jsonPath("$.cambiosAlerta[1].alerta").value("AGRESIVA"))
                .andExpect(jsonPath("$.cambiosAlerta[1].autor").value("Ana"))
                .andExpect(jsonPath("$.cambiosAlerta[1].activa").value(true))
                .andExpect(jsonPath("$.cambiosAlerta[1].fecha", notNullValue()));

        String duenio = cliente.token();
        enviar(get("/api/v1/mascotas/" + mascota), duenio).andExpect(status().isOk())
                .andExpect(jsonPath("$.agresiva").doesNotExist());
        historial(duenio).andExpect(status().isForbidden());
        observar(duenio, "{\"texto\": \"Hola\"}").andExpect(status().isForbidden());
        enviar(patch("/api/v1/mascotas/" + mascota + "/alertas"), duenio, "{\"agresiva\": false}")
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HU-18 escenario 4: una mascota marcada «no admitir» no se agenda en línea y no se dice el motivo")
    void noAdmitir() throws Exception {
        enviar(patch("/api/v1/mascotas/" + mascota + "/alertas"), tokenTrabajador, "{\"noAdmitir\": true}")
                .andExpect(status().isOk());
        reservar(cliente.token(), a("08:00")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("MASCOTA_NO_ADMITIDA"))
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsStringIgnoringCase("agresiv"))));
    }

    @Test
    @DisplayName("HU-13: pendientes de recoger con tiempo de espera, plazo vencido resaltado y salida al entregar")
    void pendientesDeRecoger() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        cambiar(id, "RECIBIDA");
        cambiar(id, "EN_ATENCION");
        cambiar(id, "LISTA_PARA_RECOGER");
        pendientes().andExpect(jsonPath("$[?(@.id == %d)].plazoVencido".formatted(id)).value(org.hamcrest.Matchers
                .contains((Object) null)));

        parametro("PLAZO_RECOGIDA_MIN", 30);
        bd.update("update cita set hora_lista = now() - interval '45 minutes' where id = ?", id);
        pendientes().andExpect(jsonPath("$[?(@.id == %d)].plazoVencido".formatted(id)).value(org.hamcrest.Matchers
                        .contains(true)))
                .andExpect(jsonPath("$[?(@.id == %d)].minutosEsperando".formatted(id)).value(org.hamcrest.Matchers
                        .everyItem(org.hamcrest.Matchers.greaterThanOrEqualTo(40))))
                .andExpect(jsonPath("$[?(@.id == %d)].cliente.nombre".formatted(id)).value(org.hamcrest.Matchers
                        .contains("Laura Gómez")));

        cambiar(id, "ENTREGADA");
        pendientes().andExpect(jsonPath("$[?(@.id == %d)]".formatted(id)).isEmpty());
        enviar(get("/api/v1/citas/pendientes-recoger"), cliente.token()).andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HU-19: con CARNET_BLOQUEA_AGENDA el cliente no agenda con el carnet vencido el día de la cita; sin el parámetro solo se advierte")
    void carnetVencido() throws Exception {
        enviar(put("/api/v1/mascotas/" + mascota), cliente.token(), """
                {"nombre": "Max", "raza": "Poodle", "tamano": "PEQUENO", "vacunacionVence": "%s"}"""
                .formatted(DIA.minusDays(1))).andExpect(status().isOk());
        long id = reservarId(cliente.token(), a("08:00"));
        enviar(get("/api/v1/citas/" + id + "/ficha"), tokenTrabajador)
                .andExpect(jsonPath("$.mascota.vacunacionVencida").value(true));

        parametro("CARNET_BLOQUEA_AGENDA", true);
        reservar(cliente.token(), a("10:00")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("CARNET_VENCIDO"));
        reservar(tokenTrabajador, a("10:00")).andExpect(status().isCreated());
    }

    private long atendida(String inicio) throws Exception {
        long id = reservarId(cliente.token(), inicio);
        for (String estado : new String[] {"RECIBIDA", "EN_ATENCION", "LISTA_PARA_RECOGER", "ENTREGADA"}) {
            cambiar(id, estado);
        }
        return id;
    }

    private void cambiar(long id, String estado) throws Exception {
        enviar(post("/api/v1/citas/" + id + "/transiciones"), tokenTrabajador, "{\"estado\": \"%s\"}".formatted(estado))
                .andExpect(status().isOk());
    }

    private ResultActions observar(String token, String json) throws Exception {
        return enviar(post("/api/v1/mascotas/" + mascota + "/observaciones"), token, json);
    }

    private ResultActions historial(String token) throws Exception {
        return enviar(get("/api/v1/mascotas/" + mascota + "/historial"), token);
    }

    private ResultActions pendientes() throws Exception {
        return enviar(get("/api/v1/citas/pendientes-recoger?sedeId=" + sede), tokenTrabajador)
                .andExpect(status().isOk());
    }
}
