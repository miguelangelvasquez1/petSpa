package co.petspa.notificaciones.servicio;

import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.repositorio.GroomerRepositorio;
import co.petspa.agenda.servicio.RetrasoServicio;
import co.petspa.agenda.servicio.RetrasoServicio.TurnoHoy;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.citas.servicio.ProyeccionRetraso;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.repositorio.ClienteRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.Rol;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import co.petspa.notificaciones.repositorio.PlantillaRepositorio;
import java.time.Duration;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * «Voy tarde»: un trabajador avisa a qué hora llega a su turno de hoy. Se bloquea ese rato en la agenda y se avisa a
 * los clientes cuya cita se corre. El trabajador solo registra sus retrasos; el administrador, los de cualquiera.
 */
@Service
public class RetrasoTrabajador {

    private final RetrasoServicio retrasos;
    private final GroomerRepositorio groomers;
    private final CitaRepositorio citas;
    private final ClienteRepositorio clientes;
    private final NotificacionRepositorio notificaciones;
    private final PlantillaRepositorio plantillas;
    private final Destinatarios destinatarios;
    private final ApplicationEventPublisher eventos;
    private final ZoneId zona;

    RetrasoTrabajador(RetrasoServicio retrasos, GroomerRepositorio groomers, CitaRepositorio citas,
            ClienteRepositorio clientes, NotificacionRepositorio notificaciones, PlantillaRepositorio plantillas,
            Destinatarios destinatarios, ApplicationEventPublisher eventos,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.retrasos = retrasos;
        this.groomers = groomers;
        this.citas = citas;
        this.clientes = clientes;
        this.notificaciones = notificaciones;
        this.plantillas = plantillas;
        this.destinatarios = destinatarios;
        this.eventos = eventos;
        this.zona = zona;
    }

    /**
     * {@code yaAvisado}: ya se le avisaron esos mismos minutos. {@code tieneCanal}: false si el cliente no acepta
     * WhatsApp ni tiene correo; hay que llamarlo.
     */
    public record Afectada(Cita cita, Cliente cliente, int retrasoMin, boolean yaAvisado, boolean tieneCanal) {
    }

    /** {@code sinCanal}: citas elegidas a las que no se les pudo avisar; hay que llamar. */
    public record Resultado(Long retrasoId, int programados, List<Long> sinCanal) {
    }

    private record Corrida(Cita cita, int minutos) {
    }

    @Transactional(readOnly = true)
    public List<TurnoHoy> turnos(UsuarioActual usuario) {
        return usuario.rol() == Rol.ADMIN ? retrasos.turnosDeHoy(null)
                : groomers.findByUsuarioId(usuario.id()).map(g -> retrasos.turnosDeHoy(g.getId())).orElse(List.of());
    }

    /** A quién afectaría el retraso, sin registrarlo todavía. */
    @Transactional(readOnly = true)
    public List<Afectada> afectadas(UsuarioActual usuario, Long groomerId, Long sedeId, LocalTime llegada) {
        exigirPermiso(usuario, groomerId);
        List<Corrida> corridas = corridas(groomerId, sedeId, llegada);
        Map<Long, Cliente> porId = clientes.findAllById(corridas.stream()
                .map(c -> c.cita().getMascota().getClienteId()).distinct().toList()).stream()
                .collect(Collectors.toMap(Cliente::getId, Function.identity()));
        return corridas.stream().map(c -> new Afectada(c.cita(), porId.get(c.cita().getMascota().getClienteId()),
                c.minutos(), Integer.valueOf(c.minutos()).equals(c.cita().getRetrasoMin()),
                destinatarios.principal(c.cita()).isPresent())).toList();
    }

    /** Registra (o actualiza) el retraso y avisa a las citas elegidas. Sin citas, solo bloquea el rato. */
    @Transactional
    public Resultado registrar(UsuarioActual usuario, Long groomerId, Long sedeId, LocalTime llegada,
            List<Long> citaIds) {
        exigirPermiso(usuario, groomerId);
        Map<Long, Corrida> corridas = corridas(groomerId, sedeId, llegada).stream()
                .collect(Collectors.toMap(c -> c.cita().getId(), Function.identity()));
        Set<Long> pedidas = new LinkedHashSet<>(citaIds);
        if (!corridas.keySet().containsAll(pedidas)) {
            throw new ErrorNegocio(CodigoError.CONFLICTO,
                    "La agenda cambió mientras elegías a quién avisar. Revisa la lista de nuevo.");
        }
        Long retrasoId = retrasos.registrar(groomerId, sedeId, llegada).getId();
        PlantillaMensaje plantilla = plantillas.findByTipo(TipoPlantilla.RETRASO).orElseThrow();
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        int programados = 0;
        List<Long> sinCanal = new ArrayList<>();
        for (Long id : pedidas) {
            Corrida corrida = corridas.get(id);
            var destino = destinatarios.principal(corrida.cita());
            if (destino.isEmpty()) {
                sinCanal.add(id);
                continue;
            }
            // Un aviso anterior que aún no sale llevaría los minutos viejos.
            notificaciones.findByCitaIdAndEstado(id, EstadoNotificacion.PROGRAMADA).stream()
                    .filter(n -> n.getTipo() == TipoPlantilla.RETRASO).forEach(Notificacion::cancelar);
            notificaciones.save(Notificacion.aAgendado(id, plantilla, destino.get().canal(), destino.get().valor(),
                    ahora, null, corrida.minutos()));
            corrida.cita().avisarRetraso(corrida.minutos());
            programados++;
        }
        if (programados > 0) {
            eventos.publishEvent(new EnvioInmediato.Pedido());
        }
        return new Resultado(retrasoId, programados, sinCanal);
    }

    @Transactional
    public void quitar(UsuarioActual usuario, Long retrasoId) {
        retrasos.quitar(retrasoId, usuario.rol() == Rol.ADMIN ? null
                : groomers.findByUsuarioId(usuario.id()).map(Groomer::getId)
                        .orElseThrow(() -> ErrorNegocio.noEncontrado("el retraso")));
    }

    /** Citas confirmadas que empezarían más tarde, en orden de hora. A quien ya está en la sede no se le escribe. */
    private List<Corrida> corridas(Long groomerId, Long sedeId, LocalTime llegada) {
        RetrasoServicio.Comparacion c = retrasos.comparar(groomerId, sedeId, llegada);
        OffsetDateTime medianoche = c.fecha().atStartOfDay(zona).toOffsetDateTime();
        List<Cita> delDia = citas.entre(medianoche, medianoche.plusDays(1), sedeId).stream()
                .filter(x -> !EstadoCita.LIBERAN_CUPO.contains(x.getEstado())).toList();
        Map<Long, Integer> minutos = ProyeccionRetraso.retrasos(delDia.stream().map(this::atencion).toList(),
                c.aTiempo(), c.conRetraso());
        return delDia.stream().filter(x -> x.getEstado() == EstadoCita.CONFIRMADA
                        && minutos.getOrDefault(x.getId(), 0) >= RetrasoServicio.MINIMO_MIN)
                .map(x -> new Corrida(x, Math.min(minutos.get(x.getId()), RetrasoServicio.MAXIMO_MIN))).toList();
    }

    private ProyeccionRetraso.Atencion atencion(Cita c) {
        boolean porEmpezar = c.getEstado() == EstadoCita.CONFIRMADA || c.getEstado() == EstadoCita.RECIBIDA;
        int inicio = minuto(c.getInicio());
        int fin = inicio + (int) Duration.between(c.getInicio(), c.getFin()).toMinutes();
        if (c.getHoraLista() != null) {
            fin = Math.clamp(minuto(c.getHoraLista()), inicio, fin);
        }
        return new ProyeccionRetraso.Atencion(c.getId(), inicio, fin, !porEmpezar);
    }

    private int minuto(OffsetDateTime momento) {
        return momento.atZoneSameInstant(zona).toLocalTime().toSecondOfDay() / 60;
    }

    private void exigirPermiso(UsuarioActual usuario, Long groomerId) {
        if (usuario.rol() != Rol.ADMIN && groomers.findByUsuarioId(usuario.id())
                .filter(g -> g.getId().equals(groomerId)).isEmpty()) {
            throw new ErrorNegocio(CodigoError.SIN_PERMISO, "Solo puedes registrar tus propios retrasos.");
        }
    }
}
