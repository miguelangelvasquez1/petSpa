package co.petspa.citas.servicio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.Turno;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.GroomerRepositorio;
import co.petspa.agenda.servicio.CapacidadServicio;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.dominio.TransicionInvalida;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.citas.servicio.AvisosDeCita.AvisoFallido;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.repositorio.ClienteRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.servicio.Parametros;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Agenda del día del personal (HU-8), búsqueda y ficha de recepción (HU-17) y cambios de estado de la cita.
 * Lo que devuelve incluye alertas internas: solo lo usa el personal (Ley 1581).
 */
@Service
public class AgendaServicio {

    private final CitaRepositorio citas;
    private final ClienteRepositorio clientes;
    private final GroomerRepositorio groomers;
    private final AsignacionRepositorio asignaciones;
    private final CapacidadServicio capacidad;
    private final Parametros parametros;
    private final AvisosDeCita avisos;
    private final ApplicationEventPublisher eventos;
    private final ZoneId zona;

    AgendaServicio(CitaRepositorio citas, ClienteRepositorio clientes, GroomerRepositorio groomers,
            AsignacionRepositorio asignaciones, CapacidadServicio capacidad, Parametros parametros, AvisosDeCita avisos,
            ApplicationEventPublisher eventos, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.citas = citas;
        this.clientes = clientes;
        this.groomers = groomers;
        this.asignaciones = asignaciones;
        this.capacidad = capacidad;
        this.parametros = parametros;
        this.avisos = avisos;
        this.eventos = eventos;
        this.zona = zona;
    }

    private static final int MAX_DIAS_AGENDA = 62;

    /** {@code llegadaTarde}: null si la tolerancia de llegada aún no está definida. */
    public record Fila(Cita cita, Cliente cliente, List<AvisoFallido> avisosFallidos, Boolean llegadaTarde) {
    }

    public record Agenda(LocalDate fecha, Long sedeId, List<Fila> citas) {
    }

    /**
     * Citas de {@code fecha} a {@code hasta}, ambas incluidas. Sin {@code sedeId} y para un solo día, el trabajador ve
     * la sede donde está asignado; si no tiene asignación (o es un administrador sin perfil de trabajador), o si pide
     * varios días, ve todas las sedes.
     */
    @Transactional(readOnly = true)
    public Agenda agenda(UsuarioActual usuario, LocalDate fecha, LocalDate hasta, Long sedeId) {
        validarRango(fecha, hasta);
        Long sede = sedeId != null || !hasta.equals(fecha) ? sedeId : sedeDelTrabajador(usuario, fecha).orElse(null);
        return new Agenda(fecha, sede, filas(citas.entre(inicioDe(fecha), inicioDe(hasta.plusDays(1)), sede)));
    }

    /** HU-17: por código de la cita, nombre de la mascota o del propietario, o celular. Solo citas del rango. */
    @Transactional(readOnly = true)
    public List<Fila> buscar(String q, LocalDate fecha, LocalDate hasta) {
        validarRango(fecha, hasta);
        String limpio = q == null ? "" : q.strip();
        if (limpio.length() < 2) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Escribe al menos 2 caracteres para buscar.");
        }
        String digitos = limpio.replaceAll("[\\s()+-]", "");
        String telefono = digitos.matches("\\d{3,}") ? "%" + digitos + "%" : "";
        return filas(citas.buscar(inicioDe(fecha), inicioDe(hasta.plusDays(1)), limpio.toUpperCase(Locale.ROOT),
                "%" + escapar(limpio.toLowerCase(Locale.ROOT)) + "%", telefono));
    }

    @Transactional(readOnly = true)
    public Fila ficha(Long id) {
        Cita cita = citas.findDetalleById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("la cita"));
        return filas(List.of(cita)).getFirst();
    }

    /**
     * Citas confirmadas que aún no empiezan y para las que ya no alcanzan los trabajadores de su sede (por una
     * ausencia o un cambio de tramos). Se listan todas las del tramo lleno: el personal decide cuál mover.
     */
    @Transactional(readOnly = true)
    public List<Fila> sinCupo(LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde) || hasta.isAfter(desde.plusYears(1))) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "El rango de fechas debe ser de máximo un año.");
        }
        List<Cita> delRango = citas.entre(desde.atStartOfDay(zona).toOffsetDateTime(),
                hasta.plusDays(1).atStartOfDay(zona).toOffsetDateTime(), null).stream()
                .filter(c -> !EstadoCita.LIBERAN_CUPO.contains(c.getEstado())).toList();
        record SedeDia(Long sede, LocalDate fecha) {
        }
        Map<SedeDia, List<Cita>> porSedeDia = delRango.stream()
                .collect(Collectors.groupingBy(c -> new SedeDia(c.getSede().getId(), local(c.getInicio()).toLocalDate())));
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        List<Cita> afectadas = porSedeDia.entrySet().stream().flatMap(e -> {
            List<Turno> turnos = capacidad.jornada(e.getKey().sede(), e.getKey().fecha())
                    .map(CapacidadServicio.Jornada::turnos).orElse(List.of());
            List<CalculoFranjas.Ocupacion> ocupadas = e.getValue().stream()
                    .map(c -> new CalculoFranjas.Ocupacion(local(c.getInicio()), local(c.getFin()))).toList();
            return e.getValue().stream()
                    .filter(c -> c.getEstado() == EstadoCita.CONFIRMADA && c.getInicio().isAfter(ahora))
                    .filter(c -> !CalculoFranjas.cabe(local(c.getInicio()), local(c.getFin()), turnos, ocupadas, 0));
        }).sorted(Comparator.comparing(Cita::getInicio)).toList();
        return filas(afectadas);
    }

    private void validarRango(LocalDate desde, LocalDate hasta) {
        if (hasta.isBefore(desde) || hasta.isAfter(desde.plusDays(MAX_DIAS_AGENDA - 1))) {
            throw new ErrorNegocio(CodigoError.VALIDACION,
                    "El rango de fechas debe ser de máximo " + MAX_DIAS_AGENDA + " días.");
        }
    }

    private OffsetDateTime inicioDe(LocalDate fecha) {
        return fecha.atStartOfDay(zona).toOffsetDateTime();
    }

    private LocalDateTime local(OffsetDateTime momento) {
        return momento.atZoneSameInstant(zona).toLocalDateTime();
    }

    /**
     * HU-13: mascotas listas que aún no se recogen. {@code plazoVencido} es null si PLAZO_RECOGIDA_MIN no está
     * definido: sin plazo no se resalta ninguna.
     */
    public record Pendiente(Cita cita, Cliente cliente, long minutosEsperando, OffsetDateTime venceEn,
            Boolean plazoVencido) {
    }

    @Transactional(readOnly = true)
    public List<Pendiente> pendientesDeRecoger(Long sedeId) {
        List<Cita> lista = citas.pendientesDeRecoger(sedeId);
        Map<Long, Cliente> porId = clientesDe(lista);
        Optional<Integer> plazo = parametros.entero(ClaveParametro.PLAZO_RECOGIDA_MIN);
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        return lista.stream().map(c -> {
            OffsetDateTime vence = plazo.map(p -> c.getHoraLista().plusMinutes(p)).orElse(null);
            return new Pendiente(c, porId.get(c.getMascota().getClienteId()),
                    Math.max(0, Duration.between(c.getHoraLista(), ahora).toMinutes()), vence,
                    vence == null ? null : ahora.isAfter(vence));
        }).toList();
    }

    /**
     * Cambios de estado del personal (HU-8, HU-17). Pasar a EN_ATENCION asigna el trabajador: el indicado o, si no se
     * indica, el perfil de trabajador de quien hace el cambio. CANCELADA va por {@code ReservaServicio#cancelar}.
     */
    @Transactional
    public Fila transicionar(UsuarioActual usuario, Long id, EstadoCita destino, Long groomerId) {
        Cita cita = citas.findDetalleById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("la cita"));
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        switch (destino) {
            case RECIBIDA -> cita.recibir(ahora);
            case EN_ATENCION -> cita.iniciarAtencion(quienAtiende(usuario, groomerId));
            case LISTA_PARA_RECOGER -> cita.marcarLista(ahora);
            case ENTREGADA -> cita.entregar(ahora);
            case NO_ASISTIO -> cita.marcarNoAsistio(ahora);
            default -> throw new TransicionInvalida(cita.getEstado(), destino);
        }
        citas.saveAndFlush(cita);
        switch (destino) {
            case LISTA_PARA_RECOGER -> publicar(cita, CitaEvento.Tipo.LISTA_PARA_RECOGER);
            case ENTREGADA -> publicar(cita, CitaEvento.Tipo.ENTREGADA);
            case NO_ASISTIO -> publicar(cita, CitaEvento.Tipo.NO_ASISTIO);
            default -> {
                // RECIBIDA y EN_ATENCION no generan avisos
            }
        }
        return filas(List.of(cita)).getFirst();
    }

    private void publicar(Cita cita, CitaEvento.Tipo tipo) {
        eventos.publishEvent(new CitaEvento(cita.getId(), tipo));
    }

    private Groomer quienAtiende(UsuarioActual usuario, Long groomerId) {
        Optional<Groomer> groomer = groomerId != null ? groomers.findById(groomerId)
                : groomers.findByUsuarioId(usuario.id());
        return groomer.filter(Groomer::isActivo).orElseThrow(() -> new ErrorNegocio(CodigoError.VALIDACION,
                groomerId != null ? "Ese trabajador no existe o está inactivo." : "Indica qué trabajador la atiende."));
    }

    /** Si trabaja en varias sedes ese día: la del tramo en curso o el siguiente (hoy), o la del primero (otra fecha). */
    private Optional<Long> sedeDelTrabajador(UsuarioActual usuario, LocalDate fecha) {
        return groomers.findByUsuarioId(usuario.id()).flatMap(g -> {
            List<AsignacionTrabajador> tramos = asignaciones.delDia(g.getId(), (short) fecha.getDayOfWeek().getValue())
                    .stream().sorted(Comparator.comparing(AsignacionTrabajador::getHoraInicio,
                            Comparator.nullsFirst(Comparator.naturalOrder()))).toList();
            LocalDateTime ahora = LocalDateTime.now(zona);
            boolean hoy = fecha.equals(ahora.toLocalDate());
            return tramos.stream()
                    .filter(t -> !hoy || t.getHoraFin() == null || t.getHoraFin().isAfter(ahora.toLocalTime()))
                    .findFirst()
                    .or(() -> tramos.isEmpty() ? Optional.empty() : Optional.of(tramos.getLast()))
                    .map(a -> a.getSede().getId());
        });
    }

    private List<Fila> filas(List<Cita> lista) {
        if (lista.isEmpty()) {
            return List.of();
        }
        Map<Long, Cliente> porId = clientesDe(lista);
        Map<Long, List<AvisoFallido>> fallidos = avisos.fallidos(lista.stream().map(Cita::getId).toList());
        Optional<Integer> tolerancia = parametros.entero(ClaveParametro.TOLERANCIA_LLEGADA_MIN);
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        return lista.stream().map(c -> new Fila(c, porId.get(c.getMascota().getClienteId()),
                fallidos.getOrDefault(c.getId(), List.of()),
                tolerancia.map(t -> c.getEstado() == EstadoCita.CONFIRMADA
                        && ahora.isAfter(c.getInicio().plusMinutes(
                                t + (c.getRetrasoMin() == null ? 0 : c.getRetrasoMin())))).orElse(null)))
                .toList();
    }

    private Map<Long, Cliente> clientesDe(List<Cita> lista) {
        return clientes.findAllById(lista.stream().map(c -> c.getMascota().getClienteId()).distinct().toList())
                .stream().collect(Collectors.toMap(Cliente::getId, Function.identity()));
    }

    private static String escapar(String texto) {
        return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
