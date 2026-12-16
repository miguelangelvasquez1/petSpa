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
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
        List<AsignacionTrabajador> nuevas = tramos.stream().map(t -> nueva(groomer, t, cache)).toList();
        asignaciones.deleteAll(asignaciones.findByGroomerId(groomerId));
        return asignaciones.saveAllAndFlush(nuevas);
    }

    public record Bloque(Long sedeId, LocalTime horaInicio, LocalTime horaFin, Set<Long> groomerIds) {
    }

    /**
     * Reemplaza esos días para todos los trabajadores activos: cada bloque se repite en cada día para quienes lo
     * trabajan. Todo o nada; quien no aparezca, descansa.
     */
    @Transactional
    public List<AsignacionTrabajador> definirDias(Set<DayOfWeek> dias, List<Bloque> bloques) {
        Map<Long, Groomer> personas = new HashMap<>();
        bloques.forEach(b -> b.groomerIds().forEach(id -> personas.computeIfAbsent(id, this::buscarActivo)));
        Map<Long, Sede> cache = new HashMap<>();
        List<AsignacionTrabajador> nuevas = new ArrayList<>();
        for (DayOfWeek dia : dias.stream().sorted().toList()) {
            personas.forEach((id, groomer) -> {
                List<Tramo> suyos = bloques.stream().filter(b -> b.groomerIds().contains(id))
                        .map(b -> new Tramo(dia, b.sedeId(), b.horaInicio(), b.horaFin())).toList();
                try {
                    exigirSinCruce(dia, suyos);
                } catch (ErrorNegocio e) {
                    throw new ErrorNegocio(CodigoError.VALIDACION, groomer.getNombre() + ": " + e.getMessage());
                }
                suyos.forEach(t -> nuevas.add(nueva(groomer, t, cache)));
            });
        }
        asignaciones.deleteAll(asignaciones.deActivos(dias.stream().map(d -> (short) d.getValue()).toList()));
        return asignaciones.saveAllAndFlush(nuevas);
    }

    private Groomer buscarActivo(Long id) {
        Groomer groomer = buscar(id);
        if (!groomer.isActivo()) {
            throw new ErrorNegocio(CodigoError.VALIDACION, groomer.getNombre() + " está inactivo.");
        }
        return groomer;
    }

    /** El tramo, comprobando que la sede atienda ese día y a esas horas. */
    private AsignacionTrabajador nueva(Groomer groomer, Tramo t, Map<Long, Sede> cache) {
        Sede sede = cache.computeIfAbsent(t.sedeId(), sedes::buscar);
        HorarioSede horario = sede.horario(t.dia()).filter(h -> sede.isActiva()).orElseThrow(() -> new ErrorNegocio(
                CodigoError.SEDE_NO_ATIENDE, sede.getNombre() + " no atiende el " + Dias.nombre(t.dia())
                        + ". Elige otra sede o quita ese día."));
        if (t.horaInicio() != null && (t.horaInicio().isBefore(horario.getHoraApertura())
                || t.horaFin().isAfter(horario.getHoraCierre()))) {
            throw new ErrorNegocio(CodigoError.SEDE_NO_ATIENDE, "El " + Dias.nombre(t.dia()) + " " + sede.getNombre()
                    + " atiende de " + horario.getHoraApertura() + " a " + horario.getHoraCierre()
                    + ". Ajusta las horas del tramo.");
        }
        return new AsignacionTrabajador(groomer, t.dia(), sede, t.horaInicio(), t.horaFin());
    }

    private static void exigirSinCruce(DayOfWeek dia, List<Tramo> delDia) {
        if (delDia.size() <= 1) {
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
