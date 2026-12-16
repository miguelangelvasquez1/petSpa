package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.HorarioSede;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.GroomerRepositorio;
import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.servicio.CuentasPersonal;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Trabajadores y su asignación semanal a sedes (HU-4). */
@Service
public class TrabajadorServicio {

    private final GroomerRepositorio groomers;
    private final AsignacionRepositorio asignaciones;
    private final SedeServicio sedes;
    private final CuentasPersonal cuentas;

    TrabajadorServicio(GroomerRepositorio groomers, AsignacionRepositorio asignaciones, SedeServicio sedes,
            CuentasPersonal cuentas) {
        this.groomers = groomers;
        this.asignaciones = asignaciones;
        this.sedes = sedes;
        this.cuentas = cuentas;
    }

    @Transactional(readOnly = true)
    public List<Groomer> listar() {
        return groomers.findAllByOrderByNombre();
    }

    @Transactional
    public Groomer crear(String nombre, String email, String passwordInicial) {
        Usuario usuario = cuentas.cuentaParaTrabajador(email, passwordInicial);
        if (usuario.getId() != null && groomers.existsByUsuarioId(usuario.getId())) {
            throw new ErrorNegocio(CodigoError.CONFLICTO, "Esa cuenta ya tiene perfil de trabajador.");
        }
        return groomers.saveAndFlush(new Groomer(usuario, nombre));
    }

    @Transactional
    public Groomer cambiarEstado(Long id, boolean activo) {
        Groomer groomer = buscar(id);
        groomer.cambiarEstado(activo);
        return groomer;
    }

    @Transactional(readOnly = true)
    public List<AsignacionTrabajador> asignaciones() {
        return asignaciones.findTodas();
    }

    public record Tramo(DayOfWeek dia, Long sedeId, LocalTime horaInicio, LocalTime horaFin) {
    }

    /**
     * Reemplaza la semana de un trabajador. Un día puede tener varios tramos, que no se cruzan; sin tramos, descansa.
     * Un tramo sin horas es todo el horario de la sede y no admite otros ese día.
     */
    @Transactional
    public List<AsignacionTrabajador> definirSemana(Long groomerId, List<Tramo> tramos) {
        Groomer groomer = buscar(groomerId);
        tramos.stream().collect(Collectors.groupingBy(Tramo::dia)).forEach(TrabajadorServicio::exigirSinCruce);
        Map<Long, Sede> cache = new HashMap<>();
        List<AsignacionTrabajador> nuevas = tramos.stream().map(t -> {
            Sede sede = cache.computeIfAbsent(t.sedeId(), sedes::buscar);
            HorarioSede horario = sede.horario(t.dia()).filter(h -> sede.isActiva()).orElseThrow(() -> new ErrorNegocio(
                    CodigoError.SEDE_NO_ATIENDE, sede.getNombre() + " no atiende el " + Dias.nombre(t.dia())
                            + ". Elige otra sede o déjalo en descanso."));
            if (t.horaInicio() != null && (t.horaInicio().isBefore(horario.getHoraApertura())
                    || t.horaFin().isAfter(horario.getHoraCierre()))) {
                throw new ErrorNegocio(CodigoError.SEDE_NO_ATIENDE, "El " + Dias.nombre(t.dia()) + " " + sede.getNombre()
                        + " atiende de " + horario.getHoraApertura() + " a " + horario.getHoraCierre()
                        + ". Ajusta las horas del tramo.");
            }
            return new AsignacionTrabajador(groomer, t.dia(), sede, t.horaInicio(), t.horaFin());
        }).toList();
        asignaciones.deleteAll(asignaciones.findByGroomerId(groomerId));
        return asignaciones.saveAllAndFlush(nuevas);
    }

    private static void exigirSinCruce(DayOfWeek dia, List<Tramo> delDia) {
        if (delDia.size() == 1) {
            return;
        }
        if (delDia.stream().anyMatch(t -> t.horaInicio() == null)) {
            throw new ErrorNegocio(CodigoError.VALIDACION,
                    "El " + Dias.nombre(dia) + " hay varios tramos: escribe las horas de cada uno.");
        }
        List<Tramo> enOrden = delDia.stream().sorted(Comparator.comparing(Tramo::horaInicio)).toList();
        for (int i = 1; i < enOrden.size(); i++) {
            if (enOrden.get(i).horaInicio().isBefore(enOrden.get(i - 1).horaFin())) {
                throw new ErrorNegocio(CodigoError.VALIDACION,
                        "Los tramos del " + Dias.nombre(dia) + " se cruzan: no puede estar en dos a la vez.");
            }
        }
    }

    Groomer buscar(Long id) {
        return groomers.findConUsuarioById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("el trabajador"));
    }
}
