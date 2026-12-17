package co.petspa.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.petspa.PruebaIntegracion;
import co.petspa.agenda.servicio.CapacidadServicio;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** Los horarios de estas pruebas son ficticios: los reales están pendientes de definir por el negocio. */
@DisplayName("HU-4: configurar sedes y asignación de trabajadores por día")
class SedesYTrabajadoresTest extends PruebaIntegracion {

    // Lunes y martes de la próxima semana: siempre en el futuro, para poder registrar ausencias.
    private static final LocalDate LUNES = LocalDate.now(ZoneId.of("America/Bogota"))
            .with(TemporalAdjusters.next(DayOfWeek.MONDAY));
    private static final LocalDate MARTES = LUNES.plusDays(1);
    private static final String LUNES_Y_MARTES = """
            {"horarios": [{"diaSemana": 1, "horaApertura": "08:00", "horaCierre": "12:00"},
                          {"diaSemana": 2, "horaApertura": "09:00", "horaCierre": "13:00"}]}""";

    @Autowired
    private CapacidadServicio capacidad;

    private String admin;

    @BeforeEach
    void iniciar() throws Exception {
        admin = tokenAdmin();
    }

    @Test
    @DisplayName("Escenario 1: el horario definido es el que tiene la sede; un día sin horario no se atiende")
    void horarioDeLaSede() throws Exception {
        long sede = crearSede();
        enviar(put("/api/v1/sedes/" + sede + "/horarios"), admin, LUNES_Y_MARTES).andExpect(status().isOk())
                .andExpect(jsonPath("$.horarios", hasSize(2)))
                .andExpect(jsonPath("$.horarios[0].diaSemana").value(1))
                .andExpect(jsonPath("$.horarios[0].horaApertura").value("08:00:00"))
                .andExpect(jsonPath("$.horarios[1].horaCierre").value("13:00:00"));
        long ana = crearTrabajador("Ana");
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sede)).andExpect(status().isOk());
        assertThat(capacidad.jornada(sede, LUNES)).isPresent();
        assertThat(capacidad.jornada(sede, LUNES.plusDays(2))).as("miércoles: la sede no atiende").isEmpty();

        enviar(put("/api/v1/sedes/" + sede + "/horarios"), admin, """
                {"horarios": [{"diaSemana": 1, "horaApertura": "12:00", "horaCierre": "08:00"},
                              {"diaSemana": 1, "horaApertura": "08:00", "horaCierre": "09:00"}]}""")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.codigo").value("VALIDACION"));
    }

    @Test
    @DisplayName("Escenario 2: la capacidad es el número de asignados y nadie queda en dos sedes el mismo día")
    void asignacionSemanal() throws Exception {
        long sedeA = crearSedeConHorario();
        long sedeB = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        long luis = crearTrabajador("Luis");

        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}, {\"diaSemana\": 2, \"sedeId\": %d}".formatted(sedeA, sedeB))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(2)));
        asignar(luis, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sedeA)).andExpect(status().isOk());

        assertThat(presentes(sedeA, LUNES)).isEqualTo(2);
        assertThat(presentes(sedeB, LUNES)).isZero();
        assertThat(presentes(sedeA, MARTES)).isZero();
        assertThat(presentes(sedeB, MARTES)).isEqualTo(1);

        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}, {\"diaSemana\": 1, \"sedeId\": %d}".formatted(sedeA, sedeB))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.codigo").value("VALIDACION"));

        // Mover a Ana de sede el lunes y dejarla en descanso el martes.
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sedeB)).andExpect(status().isOk());
        assertThat(presentes(sedeA, LUNES)).isEqualTo(1);
        assertThat(presentes(sedeB, LUNES)).isEqualTo(1);
        assertThat(presentes(sedeB, MARTES)).isZero();
        enviar(get("/api/v1/asignaciones"), admin).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.groomerId == %d)]".formatted(ana), hasSize(1)));
    }

    @Test
    @DisplayName("Un trabajador puede estar en la mañana en una sede y en la tarde en otra, sin cruzarse")
    void variosTramos() throws Exception {
        long sedeA = crearSedeConHorario();
        long sedeB = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        asignar(ana, tramo(sedeA, "08:00", "10:00") + "," + tramo(sedeB, "10:00", "12:00")).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
        var centro = capacidad.jornada(sedeA, LUNES).orElseThrow();
        assertThat(centro.capacidad(LocalTime.of(9, 0), LocalTime.of(9, 30))).isEqualTo(1);
        assertThat(centro.capacidad(LocalTime.of(10, 0), LocalTime.of(10, 30))).isZero();
        assertThat(capacidad.jornada(sedeB, LUNES).orElseThrow().capacidad(LocalTime.of(10, 0), LocalTime.of(12, 0)))
                .isEqualTo(1);

        asignar(ana, tramo(sedeA, "08:00", "10:30") + "," + tramo(sedeB, "10:00", "12:00"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.codigo").value("VALIDACION"));
        asignar(ana, tramo(sedeA, "07:00", "10:00")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("SEDE_NO_ATIENDE"));
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d, \"horaInicio\": \"08:00\"}".formatted(sedeA))
                .andExpect(status().isBadRequest());

        // No se recorta el horario de una sede si deja un tramo por fuera.
        enviar(put("/api/v1/sedes/" + sedeB + "/horarios"), admin, """
                {"horarios": [{"diaSemana": 1, "horaApertura": "08:00", "horaCierre": "11:00"}]}""")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.codigo").value("SEDE_NO_ATIENDE"));
    }

    @Test
    @DisplayName("Se arma un día por tramos: los dos en una sede en la mañana y en la otra en la tarde, repetido en otro día")
    void diaPorTramos() throws Exception {
        long sedeA = crearSedeConHorario();
        long sedeB = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        long luis = crearTrabajador("Luis");
        String ambos = "[%d, %d]".formatted(ana, luis);
        String bloque = "{\"sedeId\": %d, \"horaInicio\": \"%s\", \"horaFin\": \"%s\", \"groomerIds\": %s}";
        definirDias("[1, 2]", bloque.formatted(sedeA, "09:00", "10:00", ambos) + ","
                + bloque.formatted(sedeB, "10:00", "12:00", ambos)).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(8)));
        for (LocalDate fecha : new LocalDate[] {LUNES, MARTES}) {
            assertThat(capacidad.jornada(sedeA, fecha).orElseThrow().capacidad(LocalTime.of(9, 0), LocalTime.of(10, 0)))
                    .isEqualTo(2);
            assertThat(capacidad.jornada(sedeB, fecha).orElseThrow().capacidad(LocalTime.of(10, 0), LocalTime.of(12, 0)))
                    .isEqualTo(2);
        }

        // Si un día falla (la sede abre el martes a las 9) no se guarda ninguno.
        definirDias("[1, 2]", bloque.formatted(sedeA, "08:00", "12:00", ambos)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("SEDE_NO_ATIENDE"));
        definirDias("[1]", bloque.formatted(sedeA, "09:00", "11:00", "[%d]".formatted(ana)) + ","
                + bloque.formatted(sedeB, "10:00", "12:00", ambos)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"));
        definirDias("[1]", bloque.formatted(sedeA, "09:00", "11:00", "[]")).andExpect(status().isBadRequest());
        enviar(get("/api/v1/asignaciones"), admin)
                .andExpect(jsonPath("$[?(@.groomerId == %d)]".formatted(ana), hasSize(4)));

        // Sin tramos, ese día descansan; el otro no cambia.
        definirDias("[1]", "").andExpect(status().isOk());
        enviar(get("/api/v1/asignaciones"), admin)
                .andExpect(jsonPath("$[?(@.groomerId == %d)]".formatted(ana), hasSize(2)));
    }

    @Test
    @DisplayName("No se asigna a una sede el día que no atiende, ni se cierra un día con trabajadores asignados")
    void soloDiasDeAtencion() throws Exception {
        long sede = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        asignar(ana, "{\"diaSemana\": 3, \"sedeId\": %d}".formatted(sede)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("SEDE_NO_ATIENDE"));
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sede)).andExpect(status().isOk());
        enviar(put("/api/v1/sedes/" + sede + "/horarios"), admin,
                "{\"horarios\": [{\"diaSemana\": 2, \"horaApertura\": \"09:00\", \"horaCierre\": \"13:00\"}]}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.codigo").value("SEDE_NO_ATIENDE"));
    }

    @Test
    @DisplayName("Escenario 3: una sede abierta sin trabajadores asignados tiene capacidad cero")
    void sinTrabajadores() throws Exception {
        long sede = crearSedeConHorario();
        assertThat(capacidad.jornada(sede, LUNES)).hasValueSatisfying(j -> assertThat(j.turnos()).isEmpty());
    }

    @Test
    @DisplayName("Escenario 4: una ausencia baja en 1 la capacidad solo esa fecha")
    void ausencia() throws Exception {
        long sede = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        long luis = crearTrabajador("Luis");
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sede)).andExpect(status().isOk());
        asignar(luis, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sede)).andExpect(status().isOk());

        long id = crearYDevolverId("/api/v1/ausencias", admin,
                "{\"groomerId\": %d, \"desde\": \"%s\"}".formatted(luis, LUNES));
        assertThat(presentes(sede, LUNES)).isEqualTo(1);
        assertThat(presentes(sede, LUNES.plusWeeks(1))).isEqualTo(2);

        enviar(post("/api/v1/ausencias"), admin, "{\"groomerId\": %d, \"desde\": \"%s\"}".formatted(luis, LUNES))
                .andExpect(status().isConflict());
        enviar(post("/api/v1/ausencias"), admin,
                "{\"groomerId\": %d, \"desde\": \"%s\"}".formatted(luis, LocalDate.of(2020, 1, 6)))
                .andExpect(status().isBadRequest());
        enviar(get("/api/v1/ausencias?desde=" + LUNES + "&hasta=" + LUNES), tokenGroomer()).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem((int) id)));

        enviar(delete("/api/v1/ausencias/" + id), admin).andExpect(status().isNoContent());
        assertThat(presentes(sede, LUNES)).isEqualTo(2);
    }

    @Test
    @DisplayName("Una ausencia cubre un rango de fechas y, con horas, solo ese tramo de cada día")
    void ausenciaPorRangoYHoras() throws Exception {
        long sede = crearSedeConHorario();
        long ana = crearTrabajador("Ana");
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}, {\"diaSemana\": 2, \"sedeId\": %d}".formatted(sede, sede))
                .andExpect(status().isOk());
        String rango = "{\"groomerId\": %d, \"desde\": \"%s\", \"hasta\": \"%s\", \"horaInicio\": \"%s\", \"horaFin\": \"%s\"}";

        enviar(post("/api/v1/ausencias"), admin, rango.formatted(ana, LUNES, MARTES, "09:00", "10:00"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.hasta").value(MARTES.toString()));
        var lunes = capacidad.jornada(sede, LUNES).orElseThrow();
        assertThat(lunes.capacidad(LocalTime.of(8, 0), LocalTime.of(9, 0))).isEqualTo(1);
        assertThat(lunes.capacidad(LocalTime.of(9, 0), LocalTime.of(9, 30))).isZero();
        assertThat(lunes.capacidad(LocalTime.of(10, 0), LocalTime.of(12, 0))).isEqualTo(1);
        assertThat(capacidad.jornada(sede, MARTES).orElseThrow().capacidad(LocalTime.of(9, 0), LocalTime.of(9, 30))).isZero();

        // Otro tramo del mismo día sí; uno que se cruce, no.
        enviar(post("/api/v1/ausencias"), admin, rango.formatted(ana, LUNES, LUNES, "11:00", "12:00"))
                .andExpect(status().isCreated());
        enviar(post("/api/v1/ausencias"), admin, rango.formatted(ana, MARTES, MARTES, "09:30", "11:00"))
                .andExpect(status().isConflict());
        enviar(post("/api/v1/ausencias"), admin, rango.formatted(ana, MARTES, LUNES, "11:00", "12:00"))
                .andExpect(status().isBadRequest());
        enviar(post("/api/v1/ausencias"), admin,
                "{\"groomerId\": %d, \"desde\": \"%s\", \"horaInicio\": \"08:00\"}".formatted(ana, LUNES.plusWeeks(1)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Un trabajador o una sede inactivos no suman capacidad; el trabajador inactivo no puede ingresar")
    void inactivos() throws Exception {
        long sede = crearSedeConHorario();
        String email = emailNuevo();
        long ana = crearYDevolverId("/api/v1/groomers", admin,
                "{\"nombre\": \"Ana\", \"email\": \"%s\", \"passwordInicial\": \"%s\"}".formatted(email, PASSWORD));
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sede)).andExpect(status().isOk());
        iniciarSesion(email, PASSWORD);

        enviar(patch("/api/v1/groomers/" + ana + "/estado"), admin, "{\"activo\": false}").andExpect(status().isOk());
        assertThat(presentes(sede, LUNES)).isZero();
        enviar(post("/api/v1/auth/login"), null, "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, PASSWORD))
                .andExpect(status().isUnauthorized());

        enviar(patch("/api/v1/groomers/" + ana + "/estado"), admin, "{\"activo\": true}").andExpect(status().isOk());
        enviar(patch("/api/v1/sedes/" + sede + "/estado"), admin, "{\"activo\": false}").andExpect(status().isOk());
        assertThat(presentes(sede, LUNES)).isZero();
        String cliente = registrarCliente().token();
        enviar(get("/api/v1/sedes"), cliente).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem((int) sede))));
    }

    @Test
    @DisplayName("Al desactivar a un trabajador se cierra su sesión, y no revive al reactivarlo")
    void desactivarCierraLaSesion() throws Exception {
        String email = emailNuevo();
        long ana = crearYDevolverId("/api/v1/groomers", admin,
                "{\"nombre\": \"Ana\", \"email\": \"%s\", \"passwordInicial\": \"%s\"}".formatted(email, PASSWORD));
        String token = iniciarSesion(email, PASSWORD);
        enviar(get("/api/v1/agenda"), token).andExpect(status().isOk());

        enviar(patch("/api/v1/groomers/" + ana + "/estado"), admin, "{\"activo\": false}").andExpect(status().isOk());
        enviar(get("/api/v1/agenda"), token).andExpect(status().isUnauthorized());
        enviar(patch("/api/v1/groomers/" + ana + "/estado"), admin, "{\"activo\": true}").andExpect(status().isOk());
        enviar(get("/api/v1/agenda"), token).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Un administrador puede tener perfil de trabajador; un correo de cliente no")
    void perfilDeTrabajador() throws Exception {
        enviar(post("/api/v1/groomers"), admin, "{\"nombre\": \"Cliente\", \"email\": \"%s\"}"
                .formatted(registrarCliente().email())).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("CORREO_YA_REGISTRADO"));
        enviar(post("/api/v1/groomers"), admin, "{\"nombre\": \"Nuevo\", \"email\": \"%s\"}".formatted(emailNuevo()))
                .andExpect(status().isBadRequest());
        String adminNuevo = emailNuevo();
        bd.update("insert into usuario (email, password_hash, rol) values (?, 'x', 'ADMIN')", adminNuevo);
        enviar(post("/api/v1/groomers"), admin, "{\"nombre\": \"Admin que atiende\", \"email\": \"%s\"}"
                .formatted(adminNuevo)).andExpect(status().isCreated()).andExpect(jsonPath("$.esAdmin").value(true));
        enviar(post("/api/v1/groomers"), admin, "{\"nombre\": \"Otra vez\", \"email\": \"%s\"}"
                .formatted(adminNuevo)).andExpect(status().isConflict());
    }

    @Test
    @DisplayName("Solo el administrador configura; el groomer consulta sin ver correos y el cliente solo ve sedes")
    void accesoPorRol() throws Exception {
        String groomer = tokenGroomer();
        String cliente = registrarCliente().token();
        enviar(post("/api/v1/sedes"), groomer, sede("X")).andExpect(status().isForbidden());
        enviar(put("/api/v1/groomers/1/asignaciones"), groomer, "{\"dias\": []}").andExpect(status().isForbidden());
        enviar(post("/api/v1/ausencias"), groomer, "{}").andExpect(status().isForbidden());
        enviar(get("/api/v1/asignaciones"), groomer).andExpect(status().isForbidden());
        enviar(put("/api/v1/asignaciones"), groomer, "{}").andExpect(status().isForbidden());
        enviar(get("/api/v1/groomers"), cliente).andExpect(status().isForbidden());
        enviar(get("/api/v1/ausencias"), cliente).andExpect(status().isForbidden());
        enviar(get("/api/v1/sedes?incluirInactivas=true"), cliente).andExpect(status().isForbidden());
        enviar(get("/api/v1/sedes"), cliente).andExpect(status().isOk());
        crearTrabajador("Ana");
        enviar(get("/api/v1/groomers"), groomer).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].email").doesNotExist());
        enviar(get("/api/v1/sedes"), null).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("No se repite el nombre de una sede")
    void nombreUnico() throws Exception {
        String nombre = "Sede " + UUID.randomUUID();
        crearYDevolverId("/api/v1/sedes", admin, sede(nombre));
        enviar(post("/api/v1/sedes"), admin, sede(nombre.toUpperCase())).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("SEDE_DUPLICADA"));
    }

    /** Trabajadores presentes durante toda la primera hora en que la sede atiende. */
    private int presentes(long sede, LocalDate fecha) {
        return capacidad.jornada(sede, fecha).map(j -> j.capacidad(j.horario().getHoraApertura(),
                j.horario().getHoraApertura().plusHours(1))).orElse(0);
    }

    private static String tramo(long sede, String desde, String hasta) {
        return "{\"diaSemana\": 1, \"sedeId\": %d, \"horaInicio\": \"%s\", \"horaFin\": \"%s\"}".formatted(sede, desde, hasta);
    }

    private static String sede(String nombre) {
        return "{\"nombre\": \"%s\", \"direccion\": \"Calle de prueba 1\"}".formatted(nombre);
    }

    private long crearSede() throws Exception {
        return crearYDevolverId("/api/v1/sedes", admin, sede("Sede " + UUID.randomUUID()));
    }

    private long crearSedeConHorario() throws Exception {
        long id = crearSede();
        enviar(put("/api/v1/sedes/" + id + "/horarios"), admin, LUNES_Y_MARTES).andExpect(status().isOk());
        return id;
    }

    private long crearTrabajador(String nombre) throws Exception {
        return crearYDevolverId("/api/v1/groomers", admin, "{\"nombre\": \"%s\", \"email\": \"%s\", \"passwordInicial\": \"%s\"}"
                .formatted(nombre, emailNuevo(), PASSWORD));
    }

    private org.springframework.test.web.servlet.ResultActions definirDias(String dias, String tramos) throws Exception {
        return enviar(put("/api/v1/asignaciones"), admin, "{\"diasSemana\": %s, \"tramos\": [%s]}".formatted(dias, tramos));
    }

    private org.springframework.test.web.servlet.ResultActions asignar(long groomer, String dias) throws Exception {
        return enviar(put("/api/v1/groomers/" + groomer + "/asignaciones"), admin, "{\"dias\": [" + dias + "]}");
    }
}
