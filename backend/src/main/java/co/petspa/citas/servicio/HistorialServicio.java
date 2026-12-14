package co.petspa.citas.servicio;

import co.petspa.agenda.repositorio.GroomerRepositorio;
import co.petspa.auth.repositorio.UsuarioRepositorio;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.dominio.CambioAlerta;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.dominio.Observacion;
import co.petspa.clientes.repositorio.CambioAlertaRepositorio;
import co.petspa.clientes.repositorio.ObservacionRepositorio;
import co.petspa.clientes.servicio.MascotaServicio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * HU-10: historial de la mascota (citas atendidas o cerradas, de la más reciente a la más antigua, con sus
 * observaciones). HU-18: observaciones del personal y registro de alertas. Solo personal (Ley 1581).
 */
@Service
public class HistorialServicio {

    /** Una cita CONFIRMADA todavía no es historial. */
    private static final Set<EstadoCita> EN_HISTORIAL = Set.of(EstadoCita.RECIBIDA, EstadoCita.EN_ATENCION,
            EstadoCita.LISTA_PARA_RECOGER, EstadoCita.ENTREGADA, EstadoCita.CANCELADA, EstadoCita.NO_ASISTIO);
    /** HU-18 escenario 1: se observa lo que ya se atendió. */
    private static final Set<EstadoCita> ATENDIDAS = Set.of(EstadoCita.EN_ATENCION, EstadoCita.LISTA_PARA_RECOGER,
            EstadoCita.ENTREGADA);

    private final MascotaServicio mascotas;
    private final CitaRepositorio citas;
    private final ObservacionRepositorio observaciones;
    private final CambioAlertaRepositorio cambiosAlerta;
    private final GroomerRepositorio groomers;
    private final UsuarioRepositorio usuarios;

    HistorialServicio(MascotaServicio mascotas, CitaRepositorio citas, ObservacionRepositorio observaciones,
            CambioAlertaRepositorio cambiosAlerta, GroomerRepositorio groomers, UsuarioRepositorio usuarios) {
        this.mascotas = mascotas;
        this.citas = citas;
        this.observaciones = observaciones;
        this.cambiosAlerta = cambiosAlerta;
        this.groomers = groomers;
        this.usuarios = usuarios;
    }

    /** {@code autores}: nombre de quien escribió cada observación o cambió cada alerta, por id de usuario. */
    public record Historial(Mascota mascota, List<Cita> citas, List<Observacion> observaciones,
            List<CambioAlerta> cambiosAlerta, Map<Long, String> autores) {
    }

    @Transactional(readOnly = true)
    public Historial historial(UsuarioActual usuario, Long mascotaId) {
        Mascota mascota = mascotas.buscar(usuario, mascotaId);
        List<Observacion> notas = observaciones.findByMascotaIdOrderByCreadoEnDescIdDesc(mascotaId);
        List<CambioAlerta> cambios = cambiosAlerta.deMascotaYDueno(mascotaId, mascota.getClienteId());
        return new Historial(mascota, citas.findByMascotaIdAndEstadoInOrderByInicioDesc(mascotaId, EN_HISTORIAL),
                notas, cambios, autores(Stream.concat(notas.stream().map(Observacion::getAutorId),
                        cambios.stream().map(CambioAlerta::getAutorId)).distinct().toList()));
    }

    public record Registrada(Observacion observacion, String autor) {
    }

    @Transactional
    public Registrada observar(UsuarioActual autor, Long mascotaId, Long citaId, String texto) {
        mascotas.buscar(autor, mascotaId);
        if (texto == null || texto.isBlank()) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Escribe la observación.");
        }
        if (citaId != null) {
            Cita cita = citas.findById(citaId).filter(c -> c.getMascota().getId().equals(mascotaId))
                    .orElseThrow(() -> ErrorNegocio.noEncontrado("la cita de esta mascota"));
            if (!ATENDIDAS.contains(cita.getEstado())) {
                throw new ErrorNegocio(CodigoError.CONFLICTO,
                        "Las observaciones de una cita se registran cuando ya empezó la atención.");
            }
        }
        Observacion o = observaciones.saveAndFlush(new Observacion(mascotaId, citaId, autor.id(), texto));
        return new Registrada(o, autores(List.of(autor.id())).get(autor.id()));
    }

    /** Nombre del perfil de trabajador; si no tiene (un ADMIN sin perfil), su correo. */
    private Map<Long, String> autores(Collection<Long> usuarioIds) {
        Map<Long, String> nombres = new HashMap<>();
        if (usuarioIds.isEmpty()) {
            return nombres;
        }
        usuarios.findAllById(usuarioIds).forEach(u -> nombres.put(u.getId(), u.getEmail()));
        groomers.findByUsuarioIdIn(usuarioIds).forEach(g -> nombres.put(g.getUsuario().getId(), g.getNombre()));
        return nombres;
    }

}
