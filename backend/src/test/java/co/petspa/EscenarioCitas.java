package co.petspa;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Escenario común del Sprint 3: una sede abierta de 08:00 a 12:00 todos los días, un servicio de 60 min para tamaño
 * pequeño, un trabajador asignado toda la semana (capacidad 1), un cliente con cuenta y su mascota. Horarios,
 * duraciones y precios ficticios. Los parámetros pendientes vuelven a NULL al terminar cada prueba.
 */
public abstract class EscenarioCitas extends PruebaIntegracion {

    protected static final ZoneId BOGOTA = ZoneId.of("America/Bogota");
    protected static final LocalDate DIA = LocalDate.now(BOGOTA).plusDays(3);

    protected String admin;
    protected Cuenta cliente;
    protected long sede;
    protected long servicio;
    protected long mascota;
    protected long trabajador;
    protected String tokenTrabajador;

    @BeforeEach
    void prepararEscenario() throws Exception {
        admin = tokenAdmin();
        sede = crearYDevolverId("/api/v1/sedes", admin,
                "{\"nombre\": \"Sede %s\", \"direccion\": \"Calle 1\"}".formatted(UUID.randomUUID()));
        StringBuilder semana = new StringBuilder();
        for (int d = 1; d <= 7; d++) {
            semana.append(d > 1 ? "," : "")
                    .append("{\"diaSemana\": %d, \"horaApertura\": \"08:00\", \"horaCierre\": \"12:00\"}".formatted(d));
        }
        enviar(put("/api/v1/sedes/" + sede + "/horarios"), admin, "{\"horarios\": [" + semana + "]}")
                .andExpect(status().isOk());
        servicio = crearYDevolverId("/api/v1/servicios", admin, """
                {"nombre": "Baño %s", "descripcion": "Prueba", "tarifas": [
                 {"tamano": "PEQUENO", "duracionMin": 60, "valor": 1000}]}""".formatted(UUID.randomUUID()));
        String email = emailNuevo();
        trabajador = crearYDevolverId("/api/v1/groomers", admin,
                "{\"nombre\": \"Ana\", \"email\": \"%s\", \"passwordInicial\": \"%s\"}".formatted(email, PASSWORD));
        StringBuilder dias = new StringBuilder();
        for (int d = 1; d <= 7; d++) {
            dias.append(d > 1 ? "," : "").append("{\"diaSemana\": %d, \"sedeId\": %d}".formatted(d, sede));
        }
        enviar(put("/api/v1/groomers/" + trabajador + "/asignaciones"), admin, "{\"dias\": [" + dias + "]}")
                .andExpect(status().isOk());
        tokenTrabajador = iniciarSesion(email, PASSWORD);
        cliente = registrarCliente();
        mascota = crearYDevolverId("/api/v1/mascotas", cliente.token(),
                "{\"nombre\": \"Max\", \"raza\": \"Poodle\", \"tamano\": \"PEQUENO\"}");
    }

    @AfterEach
    void parametrosPendientes() {
        bd.update("""
                update parametro set valor = null where clave in ('TOLERANCIA_LLEGADA_MIN', 'PLAZO_RECOGIDA_MIN',
                  'ANTICIPACION_CANCELAR_H', 'ANTICIPACION_RECORDATORIO_H', 'CARNET_BLOQUEA_AGENDA')""");
    }

    protected static String a(String hora) {
        return DIA + "T" + hora + ":00-05:00";
    }

    protected ResultActions reservar(String token, String inicio) throws Exception {
        String canal = token.equals(cliente.token()) ? "" : ", \"canal\": \"LOCAL\"";
        return enviar(post("/api/v1/citas"), token, "{\"mascotaId\": %d, \"servicioIds\": [%d], \"sedeId\": %d, \"inicio\": \"%s\"%s}"
                .formatted(mascota, servicio, sede, inicio, canal));
    }

    protected long reservarId(String token, String inicio) throws Exception {
        return idDe(reservar(token, inicio).andExpect(status().isCreated()));
    }

    protected void parametro(String clave, Object valor) throws Exception {
        enviar(put("/api/v1/parametros"), admin, "{\"valores\": {\"%s\": \"%s\"}}".formatted(clave, valor))
                .andExpect(status().isOk());
    }

    /** Mueve la cita para simular el paso del tiempo (empieza {@code minutos} desde ahora; negativo = ya empezó). */
    protected void moverCita(long id, int minutos) {
        bd.update("update cita set inicio = now() + make_interval(mins => ?), fin = now() + make_interval(mins => ?) "
                + "where id = ?", minutos, minutos + 60, id);
    }

    protected static long idDe(ResultActions r) throws Exception {
        return ((Number) JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }
}
