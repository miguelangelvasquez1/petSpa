package co.petspa.notificaciones;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.EscenarioCitas;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/**
 * La función solo aplica a hoy: el turno del trabajador empezó hace 10 min y las citas se mueven a esa hora. Por eso
 * no corre cerca de la medianoche. Canal LOG: los WhatsApp no salen de la aplicación.
 */
@DisplayName("Voy tarde: el trabajador avisa su retraso y los clientes afectados pueden cambiar la cita")
class RetrasoTrabajadorTest extends EscenarioCitas {

    private LocalTime inicio;
    private long primera;
    private long segunda;

    @BeforeEach
    void turnoDeHoy() throws Exception {
        LocalTime ahora = LocalTime.now(BOGOTA).truncatedTo(ChronoUnit.MINUTES);
        assumeTrue(ahora.getHour() >= 1 && ahora.getHour() < 20, "Muy cerca de la medianoche");
        inicio = ahora.minusMinutes(10);
        primera = reservarId(cliente.token(), a("08:00"));
        segunda = reservarId(cliente.token(), a("10:00"));
        bd.update("update horario_sede set hora_apertura = '00:00', hora_cierre = '23:59' where sede_id = ?", sede);
        bd.update("update asignacion_trabajador set hora_inicio = ?::time, hora_fin = '23:59' where groomer_id = ?",
                inicio.toString(), trabajador);
        // La primera empezaba con el turno y la segunda, una hora después de que termina la primera.
        ubicar(primera, inicio);
        ubicar(segunda, inicio.plusMinutes(120));
        parametro("ANTICIPACION_CANCELAR_H", 2);
    }

    @Test
    @DisplayName("Registra el retraso, avisa de inmediato a la primera cita y bloquea ese rato en la agenda")
    void registraYAvisa() throws Exception {
        enviar(get("/api/v1/retrasos/turnos"), tokenTrabajador).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1))).andExpect(jsonPath("$[0].sedeId").value(sede))
                .andExpect(jsonPath("$[0].retrasoId").doesNotExist());
        afectadas(40).andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].citaId").value(primera)).andExpect(jsonPath("$[0].retrasoMin").value(40))
                .andExpect(jsonPath("$[0].yaAvisado").value(false)).andExpect(jsonPath("$[0].tieneCanal").value(true));

        registrar(tokenTrabajador, 40, primera).andExpect(status().isOk())
                .andExpect(jsonPath("$.programados").value(1)).andExpect(jsonPath("$.sinCanal", hasSize(0)));
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(bd.queryForList(
                "select texto from notificacion where cita_id = ? and tipo = 'RETRASO' and estado = 'ENVIADA'",
                String.class, primera)).singleElement().asString().contains("40 minutos", "Mis citas"));
        assertThat(bd.queryForObject("select hora_fin from ausencia where groomer_id = ? and es_retraso",
                LocalTime.class, trabajador)).isEqualTo(inicio.plusMinutes(40));
        enviar(get("/api/v1/citas/" + primera), cliente.token()).andExpect(jsonPath("$.retrasoMin").value(40));
        afectadas(40).andExpect(jsonPath("$[0].yaAvisado").value(true));
    }

    @Test
    @DisplayName("Si el retraso crece, se reemplaza y alcanza a la segunda cita; al llegar, se quita")
    void actualizaYQuita() throws Exception {
        registrar(tokenTrabajador, 40).andExpect(status().isOk()).andExpect(jsonPath("$.programados").value(0));
        afectadas(90).andExpect(jsonPath("$", hasSize(2))).andExpect(jsonPath("$[1].retrasoMin").value(30));
        registrar(admin, 90, primera, segunda).andExpect(status().isOk())
                .andExpect(jsonPath("$.programados").value(2));
        assertThat(retrasosGuardados()).isEqualTo(1);

        long id = bd.queryForObject("select id from ausencia where groomer_id = ? and es_retraso", Long.class,
                trabajador);
        enviar(delete("/api/v1/retrasos/" + id), tokenGroomer()).andExpect(status().isNotFound());
        enviar(delete("/api/v1/retrasos/" + id), tokenTrabajador).andExpect(status().isNoContent());
        assertThat(retrasosGuardados()).isZero();
    }

    @Test
    @DisplayName("El cliente avisado cancela o reprograma sin el plazo; el que no fue avisado, no")
    void sinPlazo() throws Exception {
        registrar(tokenTrabajador, 40, primera).andExpect(status().isOk());
        enviar(post("/api/v1/citas/" + segunda + "/cancelar"), cliente.token())
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("FUERA_DE_PLAZO_CANCELACION"));
        // Ya empezó, pero aún no pasan los 40 minutos avisados.
        enviar(post("/api/v1/citas/" + primera + "/cancelar"), cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CANCELADA"));
    }

    @Test
    @DisplayName("Pasado el retraso avisado, vuelve a regir el plazo")
    void retrasoVencido() throws Exception {
        registrar(tokenTrabajador, 40, primera).andExpect(status().isOk());
        bd.update("update cita set retraso_min = 5 where id = ?", primera);
        enviar(post("/api/v1/citas/" + primera + "/cancelar"), cliente.token())
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    @DisplayName("Reprogramar quita el retraso de la cita")
    void reprogramarLimpia() throws Exception {
        registrar(tokenTrabajador, 40, primera).andExpect(status().isOk());
        bd.update("update asignacion_trabajador set hora_inicio = null, hora_fin = null where groomer_id = ?",
                trabajador);
        enviar(post("/api/v1/citas/" + primera + "/reprogramar"), cliente.token(),
                "{\"inicio\": \"%s\"}".formatted(a("09:00"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.retrasoMin").doesNotExist());
    }

    @Test
    @DisplayName("Cada trabajador registra solo lo suyo, el cliente nada y las horas imposibles se rechazan")
    void permisosYValidaciones() throws Exception {
        registrar(cliente.token(), 40, primera).andExpect(status().isForbidden());
        enviar(get("/api/v1/retrasos/turnos"), cliente.token()).andExpect(status().isForbidden());
        registrar(tokenGroomer(), 40, primera).andExpect(status().isForbidden());
        registrar(tokenTrabajador, 5).andExpect(status().isBadRequest()); // ya pasó
        registrar(tokenTrabajador, 241).andExpect(status().isBadRequest()); // supera el máximo
        registrar(tokenTrabajador, 40, segunda).andExpect(status().isConflict()); // esa cita no se corre
        assertThat(retrasosGuardados()).isZero();
    }

    private void ubicar(long cita, LocalTime hora) {
        String momento = LocalDate.now(BOGOTA) + "T" + hora + ":00-05:00";
        bd.update("update cita set inicio = ?::timestamptz, fin = ?::timestamptz + interval '60 minutes' where id = ?",
                momento, momento, cita);
    }

    private ResultActions afectadas(int minutos) throws Exception {
        return enviar(get("/api/v1/retrasos/afectadas?groomerId=%d&sedeId=%d&llegada=%s"
                .formatted(trabajador, sede, inicio.plusMinutes(minutos))), tokenTrabajador);
    }

    /** {@code minutos}: después del inicio del turno. */
    private ResultActions registrar(String token, int minutos, long... citas) throws Exception {
        return enviar(post("/api/v1/retrasos"), token, """
                {"groomerId": %d, "sedeId": %d, "llegada": "%s", "citaIds": %s}""".formatted(trabajador, sede,
                inicio.plusMinutes(minutos), Arrays.toString(citas)));
    }

    private int retrasosGuardados() {
        return bd.queryForObject("select count(*) from ausencia where groomer_id = ? and es_retraso", Integer.class,
                trabajador);
    }
}
