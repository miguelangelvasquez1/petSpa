package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.Ausencia;
import co.petspa.agenda.dominio.HorarioSede;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.dominio.Turno;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.AusenciaRepositorio;
import co.petspa.agenda.repositorio.SedeRepositorio;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Capacidad(sede, fecha, hora) = trabajadores que están en la sede a esa hora, según sus tramos del día de la semana,
 * sin contar los ausentes esa fecha. Es el número de mascotas que se atienden a la vez. La usa el cálculo de
 * disponibilidad (HU-5).
 */
@Service
public class CapacidadServicio {

    private final SedeRepositorio sedes;
    private final AsignacionRepositorio asignaciones;
    private final AusenciaRepositorio ausencias;

    CapacidadServicio(SedeRepositorio sedes, AsignacionRepositorio asignaciones, AusenciaRepositorio ausencias) {
        this.ausencias = ausencias;
        this.sedes = sedes;
        this.asignaciones = asignaciones;
    }

    public record Jornada(HorarioSede horario, List<Turno> turnos) {

        /** Menor número de trabajadores presentes a la vez en {@code [desde, hasta)}. */
        public int capacidad(LocalTime desde, LocalTime hasta) {
            return Turno.presentes(turnos, desde, hasta);
        }
    }

    /** Vacío si la sede no existe, está inactiva o no atiende ese día. */
    @Transactional(readOnly = true)
    public Optional<Jornada> jornada(Long sedeId, LocalDate fecha) {
        return jornada(sedeId, fecha, ausencias.buscar(fecha, fecha));
    }

    /** La jornada como sería con esas ausencias, sin importar las registradas. */
    @Transactional(readOnly = true)
    public Optional<Jornada> jornada(Long sedeId, LocalDate fecha, List<Ausencia> ausenciasDelDia) {
        return sedes.findConHorariosById(sedeId).filter(Sede::isActiva)
                .flatMap(sede -> sede.horario(fecha.getDayOfWeek()))
                .map(h -> new Jornada(h, turnos(sedeId, fecha, h, ausenciasDelDia)));
    }

    /** Tramos asignados a la sede ese día, menos lo que cada trabajador falte esa fecha. */
    private List<Turno> turnos(Long sedeId, LocalDate fecha, HorarioSede horario, List<Ausencia> delDia) {
        return asignaciones.activas(sedeId, (short) fecha.getDayOfWeek().getValue()).stream().flatMap(a -> {
            List<Turno> turnos = List.of(a.getHoraInicio() == null
                    ? new Turno(horario.getHoraApertura(), horario.getHoraCierre())
                    : new Turno(a.getHoraInicio(), a.getHoraFin()));
            for (Ausencia x : delDia) {
                if (x.getGroomer().getId().equals(a.getGroomer().getId())) {
                    turnos = turnos.stream().flatMap(t -> x.recortar(t).stream()).toList();
                }
            }
            return turnos.stream();
        }).toList();
    }
}
