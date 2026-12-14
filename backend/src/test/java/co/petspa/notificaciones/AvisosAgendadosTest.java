package co.petspa.notificaciones;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** Con el canal LOG: los WhatsApp no salen de la aplicación. */
@DisplayName("HU-14: avisar a los clientes agendados ante cancelaciones, inasistencias o retrasos")
class AvisosAgendadosTest extends EscenarioCitas {

    private long origen;
    private long siguiente;

    @BeforeEach
    void dosCitasDelDia() throws Exception {
        origen = reservarId(cliente.token(), a("08:00"));
        Cuenta otro = registrarCliente();
        long otraMascota = crearYDevolverId("/api/v1/mascotas", otro.token(),
                "{\"nombre\": \"Luna\", \"raza\": \"Criolla\", \"tamano\": \"PEQUENO\"}");
        siguiente = idDe(enviar(post("/api/v1/citas"), tokenTrabajador, """
                {"mascotaId": %d, "servicioIds": [%d], "sedeId": %d, "inicio": "%s", "canal": "WHATSAPP"}"""
                .formatted(otraMascota, servicio, sede, a("10:00"))).andExpect(status().isCreated()));
    }

    @Test
    @DisplayName("Escenarios 1 a 3: al cancelar se ofrece la franja a los siguientes del día y quien acepta se mueve a ella")
    void adelantarCita() throws Exception {
        candidatos("ADELANTAR_CITA").andExpect(status().isConflict()).andExpect(jsonPath("$.codigo").value("CONFLICTO"));
        enviar(post("/api/v1/citas/" + origen + "/cancelar"), tokenTrabajador).andExpect(status().isOk());

        candidatos("ADELANTAR_CITA").andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].citaId").value(siguiente))
                .andExpect(jsonPath("$[0].mascota").value("Luna"))
                .andExpect(jsonPath("$[0].yaAvisado").value(false))
                .andExpect(jsonPath("$[0].tieneCanal").value(true));
        avisar("{\"tipo\": \"ADELANTAR_CITA\", \"citaIds\": [%d]}".formatted(origen)).andExpect(status().isBadRequest());
        avisar("{\"tipo\": \"ADELANTAR_CITA\", \"citaIds\": [%d]}".formatted(siguiente)).andExpect(status().isOk())
                .andExpect(jsonPath("$.programados").value(1)).andExpect(jsonPath("$.sinCanal", hasSize(0)));
        candidatos("ADELANTAR_CITA").andExpect(jsonPath("$[0].yaAvisado").value(true));

        ejecutarCron();
        assertThat(bd.queryForObject("select estado from notificacion where cita_id = ? and tipo = 'ADELANTAR_CITA'",
                String.class, siguiente)).isEqualTo("ENVIADA");
        assertThat(bd.queryForObject("select texto from notificacion where cita_id = ? and tipo = 'ADELANTAR_CITA'",
                String.class, siguiente)).contains("Luna").contains("8:00");

        enviar(post("/api/v1/citas/" + siguiente + "/reprogramar"), tokenTrabajador,
                "{\"inicio\": \"%s\"}".formatted(a("08:00"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.inicio").value(a("08:00")));
        assertThat(bd.queryForObject("""
                select count(*) from notificacion where cita_id = ? and tipo = 'CONFIRMACION' and estado = 'PROGRAMADA'""",
                Integer.class, siguiente)).isEqualTo(1);
    }

    @Test
    @DisplayName("Escenario 4: el aviso de retraso exige los minutos y lo reciben los clientes siguientes")
    void retraso() throws Exception {
        candidatos("RETRASO").andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
        avisar("{\"tipo\": \"RETRASO\", \"citaIds\": [%d]}".formatted(siguiente)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
        avisar("{\"tipo\": \"RETRASO\", \"citaIds\": [%d], \"retrasoMin\": 20}".formatted(siguiente))
                .andExpect(status().isOk()).andExpect(jsonPath("$.programados").value(1));

        ejecutarCron();
        assertThat(bd.queryForObject("select texto from notificacion where cita_id = ? and tipo = 'RETRASO'",
                String.class, siguiente)).contains("20 minutos").contains("Luna").contains("10:00");
        avisar("{\"tipo\": \"CONFIRMACION\", \"citaIds\": [%d]}".formatted(siguiente)).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Solo el personal puede ver a quién avisar y enviar los avisos")
    void soloPersonal() throws Exception {
        enviar(get("/api/v1/citas/" + origen + "/clientes-a-avisar?tipo=RETRASO"), cliente.token())
                .andExpect(status().isForbidden());
        enviar(post("/api/v1/citas/" + origen + "/avisar-agendados"), cliente.token(),
                "{\"tipo\": \"RETRASO\", \"citaIds\": [%d], \"retrasoMin\": 20}".formatted(siguiente))
                .andExpect(status().isForbidden());
    }

    private ResultActions candidatos(String tipo) throws Exception {
        return enviar(get("/api/v1/citas/" + origen + "/clientes-a-avisar?tipo=" + tipo), tokenTrabajador);
    }

    private ResultActions avisar(String json) throws Exception {
        return enviar(post("/api/v1/citas/" + origen + "/avisar-agendados"), tokenTrabajador, json);
    }

    private void ejecutarCron() throws Exception {
        mvc.perform(post("/api/v1/internal/tareas/ejecutar").header("X-Cron-Token", TOKEN_CRON))
                .andExpect(status().isOk());
    }
}
