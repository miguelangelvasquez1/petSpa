package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.Ausencia;
import co.petspa.agenda.repositorio.AusenciaRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Ausencias de trabajadores por rango de fechas (HU-4, escenario 4). */
@Service
public class AusenciaServicio {

    private final AusenciaRepositorio ausencias;
    private final TrabajadorServicio trabajadores;
    private final ZoneId zona;

    AusenciaServicio(AusenciaRepositorio ausencias, TrabajadorServicio trabajadores,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.ausencias = ausencias;
        this.trabajadores = trabajadores;
        this.zona = zona;
    }

    /** Sin {@code desde} empieza hoy; sin {@code hasta}, un año después de {@code desde}. */
    @Transactional(readOnly = true)
    public List<Ausencia> listar(LocalDate desde, LocalDate hasta) {
        LocalDate inicio = desde != null ? desde : LocalDate.now(zona);
        return ausencias.buscar(inicio, hasta != null ? hasta : inicio.plusYears(1));
    }

    /**
     * Del {@code desde} al {@code hasta}, inclusive. Sin horas son días completos; con horas, ese tramo de cada día.
     * El tope de un año es una validación técnica contra errores de digitación.
     */
    @Transactional
    public Ausencia registrar(Long groomerId, LocalDate desde, LocalDate hasta, LocalTime horaInicio,
            LocalTime horaFin) {
        if (desde.isBefore(LocalDate.now(zona))) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La fecha de la ausencia no puede estar en el pasado.");
        }
        if (hasta.isAfter(desde.plusYears(1))) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "La ausencia no puede durar más de un año.");
        }
        boolean cruzada = ausencias.buscar(desde, hasta).stream()
                .anyMatch(a -> a.getGroomer().getId().equals(groomerId) && a.cruzaHoras(horaInicio, horaFin));
        if (cruzada) {
            throw new ErrorNegocio(CodigoError.CONFLICTO,
                    "Ese trabajador ya tiene una ausencia registrada que se cruza con esas fechas y horas.");
        }
        return ausencias.saveAndFlush(
                new Ausencia(trabajadores.buscar(groomerId), desde, hasta, horaInicio, horaFin));
    }

    @Transactional
    public void eliminar(Long id) {
        ausencias.delete(ausencias.findById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("la ausencia")));
    }
}
