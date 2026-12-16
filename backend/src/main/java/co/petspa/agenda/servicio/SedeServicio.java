package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.SedeRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sedes y su horario de atención (HU-4). */
@Service
public class SedeServicio {

    private final SedeRepositorio sedes;
    private final AsignacionRepositorio asignaciones;

    SedeServicio(SedeRepositorio sedes, AsignacionRepositorio asignaciones) {
        this.sedes = sedes;
        this.asignaciones = asignaciones;
    }

    @Transactional(readOnly = true)
    public List<Sede> listar(boolean incluirInactivas) {
        return incluirInactivas ? sedes.findAllByOrderByNombre() : sedes.findByActivaTrueOrderByNombre();
    }

    @Transactional
    public Sede crear(String nombre, String direccion) {
        exigirNombreLibre(nombre, null);
        return sedes.saveAndFlush(new Sede(nombre, direccion));
    }

    @Transactional
    public Sede actualizar(Long id, String nombre, String direccion) {
        Sede sede = buscar(id);
        exigirNombreLibre(nombre, id);
        sede.actualizar(nombre, direccion);
        return sedes.saveAndFlush(sede);
    }

    @Transactional
    public Sede cambiarEstado(Long id, boolean activa) {
        Sede sede = buscar(id);
        sede.cambiarEstado(activa);
        return sede;
    }

    /**
     * Reemplaza el horario de la semana. No se puede quitar un día en que la sede tiene trabajadores asignados ni
     * dejar un tramo por fuera del horario: primero hay que moverlos, para que la matriz nunca apunte a horas cerradas.
     */
    @Transactional
    public Sede definirHorarios(Long id, Map<DayOfWeek, Sede.Franja> semana) {
        Sede sede = buscar(id);
        for (DayOfWeek dia : DayOfWeek.values()) {
            if (!sede.atiende(dia)) {
                continue;
            }
            List<AsignacionTrabajador> tramos = asignaciones.enSede(id, (short) dia.getValue());
            Sede.Franja franja = semana.get(dia);
            if (franja == null && !tramos.isEmpty()) {
                throw new ErrorNegocio(CodigoError.SEDE_NO_ATIENDE, "Hay trabajadores asignados a " + sede.getNombre()
                        + " el " + Dias.nombre(dia) + ". Cámbialos de sede o déjalos en descanso antes de cerrar ese día.");
            }
            if (franja != null && tramos.stream().anyMatch(t -> t.getHoraInicio() != null
                    && (t.getHoraInicio().isBefore(franja.apertura()) || t.getHoraFin().isAfter(franja.cierre())))) {
                throw new ErrorNegocio(CodigoError.SEDE_NO_ATIENDE, "El " + Dias.nombre(dia) + " hay tramos de trabajadores"
                        + " en " + sede.getNombre() + " que quedarían fuera del horario. Ajústalos primero.");
            }
        }
        sede.definirHorarios(semana);
        return sedes.saveAndFlush(sede);
    }

    Sede buscar(Long id) {
        return sedes.findConHorariosById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("la sede"));
    }

    private void exigirNombreLibre(String nombre, Long idPropio) {
        sedes.findByNombreIgnoreCase(nombre.strip()).filter(s -> !s.getId().equals(idPropio)).ifPresent(s -> {
            throw new ErrorNegocio(CodigoError.SEDE_DUPLICADA,
                    "Ya existe una sede llamada \"" + s.getNombre() + "\". Edítala o usa otro nombre.");
        });
    }
}
