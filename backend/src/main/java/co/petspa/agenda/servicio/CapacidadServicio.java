package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.HorarioSede;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.SedeRepositorio;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Capacidad(sede, fecha) = trabajadores asignados a la sede ese día de la semana menos los ausentes esa fecha.
 * Es el número de mascotas que se atienden a la vez. La usa el cálculo de disponibilidad (HU-5).
 */
@Service
public class CapacidadServicio {

    private final SedeRepositorio sedes;
    private final AsignacionRepositorio asignaciones;

    CapacidadServicio(SedeRepositorio sedes, AsignacionRepositorio asignaciones) {
        this.sedes = sedes;
        this.asignaciones = asignaciones;
    }

    public record Jornada(HorarioSede horario, int capacidad) {
    }

    /** Vacío si la sede no existe, está inactiva o no atiende ese día. */
    @Transactional(readOnly = true)
    public Optional<Jornada> jornada(Long sedeId, LocalDate fecha) {
        return sedes.findConHorariosById(sedeId).filter(Sede::isActiva)
                .flatMap(sede -> sede.horario(fecha.getDayOfWeek()))
                .map(h -> new Jornada(h, (int) asignaciones.contarDisponibles(sedeId,
                        (short) fecha.getDayOfWeek().getValue(), fecha)));
    }

    @Transactional(readOnly = true)
    public int capacidad(Long sedeId, LocalDate fecha) {
        return jornada(sedeId, fecha).map(Jornada::capacidad).orElse(0);
    }
}
