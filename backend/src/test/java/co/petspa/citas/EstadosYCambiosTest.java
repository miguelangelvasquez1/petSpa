package co.petspa.citas;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

@DisplayName("HU-7, HU-8 y HU-17: reprogramar, cancelar, agenda del día, check-in y estados")
class EstadosYCambiosTest extends EscenarioCitas {

    private static final String DISPONIBILIDAD = "/api/v1/disponibilidad?mascotaId=%d&servicioIds=%d&sedeId=%d&fecha=%s";

    @Test
    @DisplayName("Una ausencia deja sin cupo las citas de esas horas, y el personal las puede consultar")
    void citasSinCupo() throws Exception {
        String sinCupo = "/api/v1/citas/sin-cupo?desde=" + DIA + "&hasta=" + DIA;
        long cita = reservarId(cliente.token(), a("09:00"));
        enviar(get(sinCupo), admin).andExpect(status().isOk()).andExpect(jsonPath("$[*].id", not(hasItem((int) cita))));

        enviar(post("/api/v1/ausencias"), admin,
                "{\"groomerId\": %d, \"desde\": \"%s\", \"horaInicio\": \"09:30\", \"horaFin\": \"11:00\"}"
                        .formatted(trabajador, DIA)).andExpect(status().isCreated());
        enviar(get(sinCupo), admin).andExpect(jsonPath("$[*].id", hasItem((int) cita)));
        enviar(get(sinCupo), cliente.token()).andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("HU-7: sin ANTICIPACION_CANCELAR_H definida, el cliente no puede cancelar en línea (422 PARAMETRO_PENDIENTE)")
    void cancelarSinParametro() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        cancelar(cliente.token(), id).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("PARAMETRO_PENDIENTE"));
    }

    @Test
    @DisplayName("HU-7 escenario 1: dentro del plazo la cita queda cancelada y la franja se libera")
    void cancelarDentroDelPlazo() throws Exception {
        parametro("ANTICIPACION_CANCELAR_H", 24);
        long id = reservarId(cliente.token(), a("08:00"));
        franjas().andExpect(jsonPath("$.franjas", not(hasItem(a("08:00")))));

        enviar(post("/api/v1/citas/" + id + "/cancelar"), cliente.token(), "{\"motivo\": \"Viaje\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("CANCELADA"));
        franjas().andExpect(jsonPath("$.franjas", hasItem(a("08:00"))));
        cancelar(cliente.token(), id).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("TRANSICION_INVALIDA"));
    }

    @Test
    @DisplayName("HU-7 escenario 2: fuera del plazo el cliente recibe 422 y el personal sí puede cancelar")
    void cancelarFueraDelPlazo() throws Exception {
        parametro("ANTICIPACION_CANCELAR_H", 24);
        long id = reservarId(cliente.token(), a("08:00"));
        moverCita(id, 120);
        cancelar(cliente.token(), id).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("FUERA_DE_PLAZO_CANCELACION"));
        enviar(post("/api/v1/citas/" + id + "/reprogramar"), cliente.token(), "{\"inicio\": \"%s\"}".formatted(a("10:00")))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("FUERA_DE_PLAZO_CANCELACION"));
        cancelar(tokenTrabajador, id).andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("CANCELADA"));
    }

    @Test
    @DisplayName("HU-7: reprogramar mueve la cita, respeta la capacidad y no se cuenta a sí misma")
    void reprogramar() throws Exception {
        parametro("ANTICIPACION_CANCELAR_H", 24);
        long id = reservarId(cliente.token(), a("08:00"));
        reservarId(tokenTrabajador, a("10:00"));

        // Con capacidad 1, 08:30 se cruza con la propia cita (08:00-09:00): se ofrece porque se excluye a sí misma.
        enviar(get("/api/v1/citas/" + id + "/disponibilidad?fecha=" + DIA), cliente.token())
                .andExpect(jsonPath("$.franjas", hasItem(a("08:30"))))
                .andExpect(jsonPath("$.franjas", not(hasItem(a("10:00")))));
        reprogramar(cliente.token(), id, a("10:00")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("FRANJA_NO_DISPONIBLE"));
        reprogramar(cliente.token(), id, a("08:30")).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CONFIRMADA"))
                .andExpect(jsonPath("$.inicio").value(a("08:30")))
                .andExpect(jsonPath("$.horaEstimadaRecogida").value(a("09:30")));
        franjas().andExpect(jsonPath("$.franjas", not(hasItem(a("08:00")))))
                .andExpect(jsonPath("$.franjas", not(hasItem(a("09:00")))));
        reprogramar(registrarCliente().token(), id, a("11:00")).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("HU-8 y HU-17 escenario 3: flujo completo de estados con hora de llegada, trabajador y hora de entrega")
    void flujoDeEstados() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        transicion(tokenTrabajador, id, "LISTA_PARA_RECOGER").andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("TRANSICION_INVALIDA"));
        transicion(tokenTrabajador, id, "RECIBIDA").andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RECIBIDA"))
                .andExpect(jsonPath("$.horaLlegada", notNullValue()));
        transicion(tokenTrabajador, id, "EN_ATENCION").andExpect(status().isOk())
                .andExpect(jsonPath("$.groomer.id").value(trabajador));
        transicion(tokenTrabajador, id, "LISTA_PARA_RECOGER").andExpect(status().isOk())
                .andExpect(jsonPath("$.horaLista", notNullValue()));
        transicion(tokenTrabajador, id, "ENTREGADA").andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("ENTREGADA"))
                .andExpect(jsonPath("$.horaEntrega", notNullValue()));
        cancelar(tokenTrabajador, id).andExpect(status().isConflict());
    }

    @Test
    @DisplayName("HU-8: un administrador sin perfil de trabajador debe indicar quién atiende")
    void iniciarSinTrabajador() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        transicion(admin, id, "RECIBIDA").andExpect(status().isOk());
        transicion(admin, id, "EN_ATENCION").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
        enviar(post("/api/v1/citas/" + id + "/transiciones"), admin,
                "{\"estado\": \"EN_ATENCION\", \"groomerId\": %d}".formatted(trabajador))
                .andExpect(status().isOk()).andExpect(jsonPath("$.groomer.nombre").value("Ana"));
    }

    @Test
    @DisplayName("HU-8: no asistió solo después de la hora de inicio y libera la franja")
    void noAsistio() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        transicion(tokenTrabajador, id, "NO_ASISTIO").andExpect(status().isConflict());
        moverCita(id, -30);
        transicion(tokenTrabajador, id, "NO_ASISTIO").andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("NO_ASISTIO"));
    }

    @Test
    @DisplayName("HU-8 escenario 1: agenda del día ordenada por hora, con datos de la mascota y alertas; por defecto la sede del trabajador")
    void agendaDelDia() throws Exception {
        long segunda = reservarId(tokenTrabajador, a("10:00"));
        long primera = reservarId(cliente.token(), a("08:00"));
        bd.update("update mascota set agresiva = true, notas = 'Muerde si le tocan las patas' where id = ?", mascota);

        enviar(get("/api/v1/agenda?fecha=" + DIA), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$.sedeId").value(sede))
                .andExpect(jsonPath("$.citas", hasSize(2)))
                .andExpect(jsonPath("$.citas[0].id").value(primera))
                .andExpect(jsonPath("$.citas[1].id").value(segunda))
                .andExpect(jsonPath("$.citas[0].mascota.raza").value("Poodle"))
                .andExpect(jsonPath("$.citas[0].mascota.tamano").value("PEQUENO"))
                .andExpect(jsonPath("$.citas[0].mascota.agresiva").value(true))
                .andExpect(jsonPath("$.citas[0].mascota.notas").value("Muerde si le tocan las patas"))
                .andExpect(jsonPath("$.citas[0].cliente.telefono").value(cliente.telefono()))
                .andExpect(jsonPath("$.citas[0].llegadaTarde").isEmpty());
        enviar(get("/api/v1/agenda?fecha=" + DIA + "&sedeId=" + sede), admin)
                .andExpect(jsonPath("$.citas", hasSize(2)));
    }

    @Test
    @DisplayName("HU-17 escenarios 1, 2 y 4: buscar por código, celular o mascota; ficha con llegada tarde")
    void checkIn() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        String codigo = com.jayway.jsonpath.JsonPath.read(enviar(get("/api/v1/citas/" + id), cliente.token())
                .andReturn().getResponse().getContentAsString(), "$.codigo");

        buscar(codigo.toLowerCase()).andExpect(jsonPath("$[*].id", hasItem((int) id)));
        buscar(cliente.telefono().substring(5)).andExpect(jsonPath("$[*].id", hasItem((int) id)));
        buscar("max").andExpect(jsonPath("$[*].id", hasItem((int) id)));
        enviar(get("/api/v1/citas/buscar?q=x"), tokenTrabajador).andExpect(status().isBadRequest());

        parametro("TOLERANCIA_LLEGADA_MIN", 15);
        moverCita(id, -60);
        enviar(get("/api/v1/citas/" + id + "/ficha"), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$.llegadaTarde").value(true))
                .andExpect(jsonPath("$.valorTotal").value(1000.0));
        moverCita(id, 60);
        enviar(get("/api/v1/citas/" + id + "/ficha"), tokenTrabajador).andExpect(jsonPath("$.llegadaTarde").value(false));
    }

    @Test
    @DisplayName("Ley 1581: el cliente no accede a la agenda, la ficha, la búsqueda ni los cambios de estado")
    void clienteSinAcceso() throws Exception {
        long id = reservarId(cliente.token(), a("08:00"));
        enviar(get("/api/v1/agenda"), cliente.token()).andExpect(status().isForbidden());
        enviar(get("/api/v1/citas/" + id + "/ficha"), cliente.token()).andExpect(status().isForbidden());
        enviar(get("/api/v1/citas/buscar?q=max"), cliente.token()).andExpect(status().isForbidden());
        transicion(cliente.token(), id, "RECIBIDA").andExpect(status().isForbidden());
    }

    private ResultActions franjas() throws Exception {
        return enviar(get(DISPONIBILIDAD.formatted(mascota, servicio, sede, DIA)), cliente.token());
    }

    private ResultActions cancelar(String token, long id) throws Exception {
        return enviar(post("/api/v1/citas/" + id + "/cancelar"), token);
    }

    private ResultActions reprogramar(String token, long id, String inicio) throws Exception {
        return enviar(post("/api/v1/citas/" + id + "/reprogramar"), token, "{\"inicio\": \"%s\"}".formatted(inicio));
    }

    private ResultActions transicion(String token, long id, String estado) throws Exception {
        return enviar(post("/api/v1/citas/" + id + "/transiciones"), token, "{\"estado\": \"%s\"}".formatted(estado));
    }

    private ResultActions buscar(String q) throws Exception {
        return enviar(get("/api/v1/citas/buscar?q=" + q + "&fecha=" + DIA), tokenTrabajador).andExpect(status().isOk());
    }
}
