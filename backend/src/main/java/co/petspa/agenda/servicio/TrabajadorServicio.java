package co.petspa.agenda.servicio;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.repositorio.AsignacionRepositorio;
import co.petspa.agenda.repositorio.GroomerRepositorio;
import co.petspa.auth.dominio.Usuario;
import co.petspa.auth.servicio.CuentasPersonal;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import java.time.DayOfWeek;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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

    /**
     * Reemplaza la semana de un trabajador: cada día trae la sede o falta (descansa). La restricción
     * UNIQUE (groomer_id, dia_semana) garantiza que no quede en dos sedes el mismo día.
     */
    @Transactional
    public List<AsignacionTrabajador> definirSemana(Long groomerId, Map<DayOfWeek, Long> sedePorDia) {
        Groomer groomer = buscar(groomerId);
        Map<Long, Sede> cache = new HashMap<>();
        Map<DayOfWeek, Sede> destino = new HashMap<>();
        sedePorDia.forEach((dia, sedeId) -> {
            Sede sede = cache.computeIfAbsent(sedeId, sedes::buscar);
            if (!sede.isActiva() || !sede.atiende(dia)) {
                throw new ErrorNegocio(CodigoError.SEDE_NO_ATIENDE,
                        sede.getNombre() + " no atiende el " + Dias.nombre(dia) + ". Elige otra sede o déjalo en descanso.");
            }
            destino.put(dia, sede);
        });
        List<AsignacionTrabajador> actuales = asignaciones.findByGroomerId(groomerId);
        for (AsignacionTrabajador a : actuales) {
            Sede sede = destino.remove(a.getDia());
            if (sede == null) {
                asignaciones.delete(a);
            } else {
                a.cambiarSede(sede); // se modifica en sitio: Hibernate inserta antes de borrar
            }
        }
        destino.forEach((dia, sede) -> asignaciones.save(new AsignacionTrabajador(groomer, dia, sede)));
        asignaciones.flush();
        return asignaciones.findByGroomerId(groomerId);
    }

    Groomer buscar(Long id) {
        return groomers.findConUsuarioById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("el trabajador"));
    }
}
