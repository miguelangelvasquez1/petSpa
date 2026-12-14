package co.petspa.citas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** Horarios, duraciones y precios ficticios: los reales están pendientes de definir por el negocio. */
@DisplayName("HU-5, HU-6 y HU-16: agendar una cita por sede y capacidad")
class CitasTest extends PruebaIntegracion {

    private static final ZoneId BOGOTA = ZoneId.of("America/Bogota");
    private static final LocalDate DIA = LocalDate.now(BOGOTA).plusDays(3);
    private static final String A_LAS_8 = DIA + "T08:00:00-05:00";

    private String admin;
    private Cuenta cliente;
    private long sede;
    private long corto;   // 60 min para tamaño pequeño
    private long largo;   // 120 min para tamaño pequeño
    private long mascota;

    @BeforeEach
    void preparar() throws Exception {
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
        corto = servicio(60, 1000);
        largo = servicio(120, 2000);
        cliente = registrarCliente();
        mascota = crearYDevolverId("/api/v1/mascotas", cliente.token(),
                "{\"nombre\": \"Max\", \"raza\": \"Poodle\", \"tamano\": \"PEQUENO\"}");
    }

    @Test
    @DisplayName("HU-5 escenarios 1, 1b y HU-16: reserva confirmada con resumen e indicaciones")
    void reservaExitosa() throws Exception {
        trabajadores(1);
        enviar(get(disponibilidad(corto, null)), cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.duracionMin").value(60))
                .andExpect(jsonPath("$.valorTotal").value(1000.0))
                .andExpect(jsonPath("$.dias", hasItem(DIA.toString())))
                .andExpect(jsonPath("$.dias", hasItem(LocalDate.now(BOGOTA).plusDays(13).toString())))
                .andExpect(jsonPath("$.dias", not(hasItem(LocalDate.now(BOGOTA).plusDays(14).toString()))));
        enviar(get(disponibilidad(corto, DIA)), cliente.token()).andExpect(status().isOk())
                .andExpect(jsonPath("$.franjas[0]").value(A_LAS_8))
                .andExpect(jsonPath("$.franjas", hasSize(7)));

        String respuesta = reservar(cliente.token(), corto, A_LAS_8, "\"indicaciones\": \"Corte cachorro, moña azul\"")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("CONFIRMADA"))
                .andExpect(jsonPath("$.canal").value("EN_LINEA"))
                .andExpect(jsonPath("$.codigo", matchesPattern("PS-[2-9A-HJ-NP-Z]{4}")))
                .andExpect(jsonPath("$.sede.id").value(sede))
                .andExpect(jsonPath("$.inicio").value(A_LAS_8))
                .andExpect(jsonPath("$.horaEstimadaRecogida").value(DIA + "T09:00:00-05:00"))
                .andExpect(jsonPath("$.valorTotal").value(1000.0))
                .andExpect(jsonPath("$.servicios[0].duracionMin").value(60))
                .andExpect(jsonPath("$.indicaciones").value("Corte cachorro, moña azul"))
                .andExpect(jsonPath("$.mascota.agresiva").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) com.jayway.jsonpath.JsonPath.read(respuesta, "$.id")).longValue();

        enviar(get("/api/v1/citas"), cliente.token()).andExpect(jsonPath("$[*].id", hasItem((int) id)));
        enviar(patch("/api/v1/citas/" + id + "/indicaciones"), cliente.token(), "{\"indicaciones\": \"\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.indicaciones").isEmpty());
        enviar(get("/api/v1/citas/" + id), registrarCliente().token()).andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("HU-4 escenario 3 y HU-5 escenario 1b: sin trabajadores asignados no se ofrece ningún día")
    void sinTrabajadores() throws Exception {
        enviar(get(disponibilidad(corto, null)), cliente.token()).andExpect(jsonPath("$.dias", hasSize(0)));
        reservar(cliente.token(), corto, A_LAS_8, null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("FRANJA_NO_DISPONIBLE"));
    }

    @Test
    @DisplayName("HU-5 escenario 4: con 2 trabajadores, 2 citas a las 08:00 llenan la franja; una cancelada la libera")
    void capacidad() throws Exception {
        trabajadores(2);
        reservar(cliente.token(), corto, A_LAS_8, null).andExpect(status().isCreated());
        enviar(get(disponibilidad(corto, DIA)), cliente.token()).andExpect(jsonPath("$.franjas", hasItem(A_LAS_8)));
        long segunda = idDe(reservar(cliente.token(), corto, A_LAS_8, null).andExpect(status().isCreated()));
        enviar(get(disponibilidad(corto, DIA)), cliente.token())
                .andExpect(jsonPath("$.franjas", not(hasItem(A_LAS_8))));
        reservar(cliente.token(), corto, A_LAS_8, null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("FRANJA_NO_DISPONIBLE"));

        bd.update("update cita set estado = 'CANCELADA' where id = ?", segunda);
        enviar(get(disponibilidad(corto, DIA)), cliente.token()).andExpect(jsonPath("$.franjas", hasItem(A_LAS_8)));
    }

    @Test
    @DisplayName("HU-5 escenario 3: un servicio de 2 h solo se ofrece donde caben las 2 h completas")
    void duracion() throws Exception {
        trabajadores(1);
        enviar(get(disponibilidad(largo, DIA)), cliente.token())
                .andExpect(jsonPath("$.franjas", hasSize(5)))
                .andExpect(jsonPath("$.franjas[4]").value(DIA + "T10:00:00-05:00"));
        enviar(get(disponibilidad(corto + "," + largo, DIA)), cliente.token())
                .andExpect(jsonPath("$.duracionMin").value(180)).andExpect(jsonPath("$.valorTotal").value(3000.0));
        reservar(cliente.token(), largo, DIA + "T10:30:00-05:00", null).andExpect(status().isConflict());
        reservar(cliente.token(), corto, DIA + "T08:15:00-05:00", null).andExpect(status().isConflict());
    }

    @Test
    @DisplayName("HU-5 escenario 2: dos reservas simultáneas de la última plaza, solo una queda")
    void concurrencia() throws Exception {
        trabajadores(1);
        String otro = registrarCliente().token();
        long otraMascota = crearYDevolverId("/api/v1/mascotas", otro,
                "{\"nombre\": \"Luna\", \"raza\": \"Beagle\", \"tamano\": \"PEQUENO\"}");
        String cuerpo1 = cuerpoReserva(mascota, corto, A_LAS_8, null);
        String cuerpo2 = cuerpoReserva(otraMascota, corto, A_LAS_8, null);
        CountDownLatch salida = new CountDownLatch(1);
        ExecutorService hilos = Executors.newFixedThreadPool(2);
        List<Callable<Integer>> tareas = List.of(
                () -> { salida.await(); return enviar(post("/api/v1/citas"), cliente.token(), cuerpo1).andReturn().getResponse().getStatus(); },
                () -> { salida.await(); return enviar(post("/api/v1/citas"), otro, cuerpo2).andReturn().getResponse().getStatus(); });
        List<Future<Integer>> futuros = new ArrayList<>();
        tareas.forEach(t -> futuros.add(hilos.submit(t)));
        salida.countDown();
        List<Integer> estados = new ArrayList<>();
        for (Future<Integer> f : futuros) {
            estados.add(f.get());
        }
        hilos.shutdown();
        assertThat(estados).containsExactlyInAnyOrder(201, 409);
        assertThat(bd.queryForObject("select count(*) from cita where sede_id = ?", Integer.class, sede)).isEqualTo(1);
    }

    @Test
    @DisplayName("Mascota no admitida, tarifa pendiente, mascota ajena y fecha fuera de los 14 días")
    void reglas() throws Exception {
        trabajadores(1);
        long sinTarifa = crearYDevolverId("/api/v1/servicios", admin, "{\"nombre\": \"Sin tarifa %s\", \"tarifas\": []}"
                .formatted(UUID.randomUUID()));
        enviar(get(disponibilidad(String.valueOf(sinTarifa), null)), cliente.token())
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("PARAMETRO_PENDIENTE"));
        reservar(registrarCliente().token(), corto, A_LAS_8, null).andExpect(status().isNotFound());
        reservar(cliente.token(), corto, DIA.plusDays(20) + "T08:00:00-05:00", null).andExpect(status().isConflict());

        bd.update("update mascota set no_admitir = true where id = ?", mascota);
        reservar(cliente.token(), corto, A_LAS_8, null).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigo").value("MASCOTA_NO_ADMITIDA"))
                .andExpect(jsonPath("$.detail", not(org.hamcrest.Matchers.containsString("admitir"))));
    }

    @Test
    @DisplayName("HU-6: el groomer agenda a nombre del cliente (aunque esté marcada no admitir) indicando el canal, con la misma capacidad")
    void porElPersonal() throws Exception {
        trabajadores(1);
        String groomer = tokenGroomer();
        bd.update("update mascota set no_admitir = true where id = ?", mascota); // el personal sí puede agendarla
        reservar(groomer, corto, A_LAS_8, null).andExpect(status().isBadRequest());
        reservar(groomer, corto, A_LAS_8, "\"canal\": \"WHATSAPP\"").andExpect(status().isCreated())
                .andExpect(jsonPath("$.canal").value("WHATSAPP"));
        reservar(groomer, corto, A_LAS_8, "\"canal\": \"LOCAL\"").andExpect(status().isConflict());
        enviar(get("/api/v1/citas?desde=" + DIA + "&hasta=" + DIA + "&sedeId=" + sede), groomer)
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)));
        enviar(get("/api/v1/citas"), groomer).andExpect(status().isBadRequest());
        enviar(get("/api/v1/citas"), cliente.token()).andExpect(jsonPath("$[0].canal").value("WHATSAPP"));
    }

    private long servicio(int minutos, int valor) throws Exception {
        return crearYDevolverId("/api/v1/servicios", admin, """
                {"nombre": "Servicio %s", "tarifas": [{"tamano": "PEQUENO", "duracionMin": %d, "valor": %d}]}"""
                .formatted(UUID.randomUUID(), minutos, valor));
    }

    private void trabajadores(int cuantos) throws Exception {
        for (int i = 0; i < cuantos; i++) {
            long id = crearYDevolverId("/api/v1/groomers", admin, "{\"nombre\": \"T%d\", \"email\": \"%s\", \"passwordInicial\": \"%s\"}"
                    .formatted(i, emailNuevo(), PASSWORD));
            StringBuilder dias = new StringBuilder();
            for (int d = 1; d <= 7; d++) {
                dias.append(d > 1 ? "," : "").append("{\"diaSemana\": %d, \"sedeId\": %d}".formatted(d, sede));
            }
            enviar(put("/api/v1/groomers/" + id + "/asignaciones"), admin, "{\"dias\": [" + dias + "]}")
                    .andExpect(status().isOk());
        }
    }

    private String disponibilidad(Object servicios, LocalDate fecha) {
        return "/api/v1/disponibilidad?mascotaId=%d&servicioIds=%s&sedeId=%d%s"
                .formatted(mascota, servicios, sede, fecha == null ? "" : "&fecha=" + fecha);
    }

    private String cuerpoReserva(long mascotaId, long servicio, String inicio, String extra) {
        return "{\"mascotaId\": %d, \"servicioIds\": [%d], \"sedeId\": %d, \"inicio\": \"%s\"%s}"
                .formatted(mascotaId, servicio, sede, inicio, extra == null ? "" : ", " + extra);
    }

    private ResultActions reservar(String token, long servicio, String inicio, String extra) throws Exception {
        return enviar(post("/api/v1/citas"), token, cuerpoReserva(mascota, servicio, inicio, extra));
    }

    private static long idDe(ResultActions r) throws Exception {
        return ((Number) com.jayway.jsonpath.JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id"))
                .longValue();
    }
}
