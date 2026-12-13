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

        assertThat(capacidad.capacidad(sedeA, LUNES)).isEqualTo(2);
        assertThat(capacidad.capacidad(sedeB, LUNES)).isZero();
        assertThat(capacidad.capacidad(sedeA, MARTES)).isZero();
        assertThat(capacidad.capacidad(sedeB, MARTES)).isEqualTo(1);

        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}, {\"diaSemana\": 1, \"sedeId\": %d}".formatted(sedeA, sedeB))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.codigo").value("VALIDACION"));

        // Mover a Ana de sede el lunes y dejarla en descanso el martes.
        asignar(ana, "{\"diaSemana\": 1, \"sedeId\": %d}".formatted(sedeB)).andExpect(status().isOk());
        assertThat(capacidad.capacidad(sedeA, LUNES)).isEqualTo(1);
        assertThat(capacidad.capacidad(sedeB, LUNES)).isEqualTo(1);
        assertThat(capacidad.capacidad(sedeB, MARTES)).isZero();
        enviar(get("/api/v1/asignaciones"), admin).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.groomerId == %d)]".formatted(ana), hasSize(1)));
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
        assertThat(capacidad.jornada(sede, LUNES)).hasValueSatisfying(j -> assertThat(j.capacidad()).isZero());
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
                "{\"groomerId\": %d, \"fecha\": \"%s\"}".formatted(luis, LUNES));
        assertThat(capacidad.capacidad(sede, LUNES)).isEqualTo(1);
        assertThat(capacidad.capacidad(sede, LUNES.plusWeeks(1))).isEqualTo(2);

        enviar(post("/api/v1/ausencias"), admin, "{\"groomerId\": %d, \"fecha\": \"%s\"}".formatted(luis, LUNES))
                .andExpect(status().isConflict());
        enviar(post("/api/v1/ausencias"), admin,
                "{\"groomerId\": %d, \"fecha\": \"%s\"}".formatted(luis, LocalDate.of(2020, 1, 6)))
                .andExpect(status().isBadRequest());
        enviar(get("/api/v1/ausencias?desde=" + LUNES + "&hasta=" + LUNES), tokenGroomer()).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem((int) id)));

        enviar(delete("/api/v1/ausencias/" + id), admin).andExpect(status().isNoContent());
        assertThat(capacidad.capacidad(sede, LUNES)).isEqualTo(2);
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
        assertThat(capacidad.capacidad(sede, LUNES)).isZero();
        enviar(post("/api/v1/auth/login"), null, "{\"email\": \"%s\", \"password\": \"%s\"}".formatted(email, PASSWORD))
                .andExpect(status().isUnauthorized());

        enviar(patch("/api/v1/groomers/" + ana + "/estado"), admin, "{\"activo\": true}").andExpect(status().isOk());
        enviar(patch("/api/v1/sedes/" + sede + "/estado"), admin, "{\"activo\": false}").andExpect(status().isOk());
        assertThat(capacidad.capacidad(sede, LUNES)).isZero();
        String cliente = registrarCliente().token();
        enviar(get("/api/v1/sedes"), cliente).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem((int) sede))));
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

    private org.springframework.test.web.servlet.ResultActions asignar(long groomer, String dias) throws Exception {
        return enviar(put("/api/v1/groomers/" + groomer + "/asignaciones"), admin, "{\"dias\": [" + dias + "]}");
    }
}
