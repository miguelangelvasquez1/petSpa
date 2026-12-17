package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Ausencia;
import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.HorarioSede;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.dominio.Turno;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.AusenciaRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Un trabajador llega tarde hoy a uno de sus turnos. Se guarda como una ausencia del inicio del turno a la hora de
 * llegada: así la web deja de ofrecer ese rato sin reglas nuevas de capacidad.
 */
@Service
public class RetrasoServicio {

    /** Límites técnicos, no valores del negocio. Con más retraso conviene registrar una ausencia. */
    public static final int MINIMO_MIN = 5;
    public static final int MAXIMO_MIN = 240;

    private final AsignacionRepositorio asignaciones;
    private final AusenciaRepositorio ausencias;
    private final CapacidadServicio capacidad;
    private final ZoneId zona;

    RetrasoServicio(AsignacionRepositorio asignaciones, AusenciaRepositorio ausencias, CapacidadServicio capacidad,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.asignaciones = asignaciones;
        this.ausencias = ausencias;
        this.capacidad = capacidad;
        this.zona = zona;
    }

    /** {@code retraso}: el que ya tiene registrado en ese turno, o null. */
    public record TurnoHoy(Groomer groomer, Sede sede, LocalTime desde, LocalTime hasta, Ausencia retraso) {
    }

    /** Turnos de la sede hoy si el trabajador llegara a tiempo y con el retraso. */
    public record Comparacion(LocalDate fecha, List<Turno> aTiempo, List<Turno> conRetraso) {
    }

    /** Turnos de hoy que aún no terminan. Sin {@code groomerId}, los de todos los trabajadores activos. */
    @Transactional(readOnly = true)
    public List<TurnoHoy> turnosDeHoy(Long groomerId) {
        LocalDateTime ahora = LocalDateTime.now(zona);
        List<Ausencia> delDia = ausencias.buscar(ahora.toLocalDate(), ahora.toLocalDate());
        return asignaciones.findTodas().stream()
                .filter(a -> a.getDia() == ahora.getDayOfWeek() && a.getGroomer().isActivo()
                        && a.getSede().isActiva() && (groomerId == null || a.getGroomer().getId().equals(groomerId)))
                .flatMap(a -> turnos(a, delDia)).filter(t -> t.hasta().isAfter(ahora.toLocalTime()))
                .sorted(Comparator.comparing(TurnoHoy::desde).thenComparing(t -> t.groomer().getNombre())).toList();
    }

    /** El tramo sin las ausencias normales de ese día; los retrasos no lo recortan. */
    private static Stream<TurnoHoy> turnos(AsignacionTrabajador a, List<Ausencia> delDia) {
        Optional<HorarioSede> horario = a.getSede().horario(a.getDia());
        if (horario.isEmpty()) {
            return Stream.empty();
        }
        List<Ausencia> suyas = delDia.stream().filter(x -> x.getGroomer().getId().equals(a.getGroomer().getId()))
                .toList();
        List<Turno> turnos = List.of(a.getHoraInicio() == null
                ? new Turno(horario.get().getHoraApertura(), horario.get().getHoraCierre())
                : new Turno(a.getHoraInicio(), a.getHoraFin()));
        for (Ausencia x : suyas) {
            if (!x.isEsRetraso()) {
                turnos = turnos.stream().flatMap(t -> x.recortar(t).stream()).toList();
            }
        }
        return turnos.stream().map(t -> new TurnoHoy(a.getGroomer(), a.getSede(), t.desde(), t.hasta(),
                suyas.stream().filter(x -> x.isEsRetraso() && x.cruzaHoras(t.desde(), t.hasta())).findFirst()
                        .orElse(null)));
    }

    @Transactional(readOnly = true)
    public Comparacion comparar(Long groomerId, Long sedeId, LocalTime llegada) {
        TurnoHoy turno = turno(groomerId, sedeId, llegada);
        LocalDate hoy = LocalDate.now(zona);
        List<Ausencia> otras = ausencias.buscar(hoy, hoy).stream()
                .filter(x -> turno.retraso() == null || !x.getId().equals(turno.retraso().getId())).toList();
        List<Ausencia> conRetraso = Stream.concat(otras.stream(),
                Stream.of(Ausencia.retraso(turno.groomer(), hoy, turno.desde(), llegada))).toList();
        return new Comparacion(hoy, turnosDe(sedeId, hoy, otras), turnosDe(sedeId, hoy, conRetraso));
    }

    private List<Turno> turnosDe(Long sedeId, LocalDate fecha, List<Ausencia> delDia) {
        return capacidad.jornada(sedeId, fecha, delDia).map(CapacidadServicio.Jornada::turnos).orElse(List.of());
    }

    /** Si ya había un retraso en ese turno, lo reemplaza con la nueva hora de llegada. */
    @Transactional
    public Ausencia registrar(Long groomerId, Long sedeId, LocalTime llegada) {
        TurnoHoy turno = turno(groomerId, sedeId, llegada);
        if (turno.retraso() != null) {
            ausencias.delete(turno.retraso());
            ausencias.flush();
        }
        return ausencias.saveAndFlush(
                Ausencia.retraso(turno.groomer(), LocalDate.now(zona), turno.desde(), llegada));
    }

    /**
     * El trabajador ya llegó o el retraso se registró por error: su turno vuelve a contar completo.
     * {@code soloDeGroomerId}: si no es null, el retraso debe ser de ese trabajador.
     */
    @Transactional
    public void quitar(Long id, Long soloDeGroomerId) {
        ausencias.delete(ausencias.findById(id)
                .filter(a -> a.isEsRetraso()
                        && (soloDeGroomerId == null || a.getGroomer().getId().equals(soloDeGroomerId)))
                .orElseThrow(() -> ErrorNegocio.noEncontrado("el retraso")));
    }

    private TurnoHoy turno(Long groomerId, Long sedeId, LocalTime llegada) {
        if (!llegada.isAfter(LocalTime.now(zona))) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La hora de llegada debe ser posterior a la hora actual.");
        }
        TurnoHoy turno = turnosDeHoy(groomerId).stream()
                .filter(t -> t.sede().getId().equals(sedeId) && t.desde().isBefore(llegada)
                        && t.hasta().isAfter(llegada))
                .findFirst().orElseThrow(() -> new ErrorNegocio(CodigoError.VALIDACION,
                        "La hora de llegada debe estar dentro del turno en esa sede. Si no alcanza a llegar, "
                                + "registra una ausencia."));
        long minutos = Duration.between(turno.desde(), llegada).toMinutes();
        if (minutos < MINIMO_MIN || minutos > MAXIMO_MIN) {
            throw new ErrorNegocio(CodigoError.VALIDACION, ("El turno empieza a las %s y el retraso debe ser de %d a "
                    + "%d minutos. Si es mayor, registra una ausencia.")
                    .formatted(turno.desde(), MINIMO_MIN, MAXIMO_MIN));
        }
        return turno;
    }
}
