package co.petspa.notificaciones.servicio;

import co.petspa.agenda.servicio.RetrasoServicio;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.repositorio.ClienteRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import co.petspa.notificaciones.repositorio.PlantillaRepositorio;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * HU-14: avisar con un clic a los clientes agendados después de una cita del mismo día y la misma sede.
 * <ul>
 * <li>ADELANTAR_CITA: la cita de origen se canceló o no asistió; se ofrece la franja liberada. Si el cliente acepta,
 * el personal reprograma su cita (HU-7) y sale una nueva confirmación.</li>
 * <li>RETRASO: la atención va retrasada; se informa a los siguientes cuántos minutos.</li>
 * </ul>
 * Los avisos van al outbox y los envía el cron como los demás (mismo canal, reintentos y respaldo por correo).
 */
@Service
public class AvisosAgendados {

    public static final int RETRASO_MINIMO = RetrasoServicio.MINIMO_MIN;
    public static final int RETRASO_MAXIMO = RetrasoServicio.MAXIMO_MIN;
    private static final Set<TipoPlantilla> TIPOS = Set.of(TipoPlantilla.ADELANTAR_CITA, TipoPlantilla.RETRASO);

    private final CitaRepositorio citas;
    private final ClienteRepositorio clientes;
    private final NotificacionRepositorio notificaciones;
    private final PlantillaRepositorio plantillas;
    private final Destinatarios destinatarios;
    private final ZoneId zona;

    AvisosAgendados(CitaRepositorio citas, ClienteRepositorio clientes, NotificacionRepositorio notificaciones,
            PlantillaRepositorio plantillas, Destinatarios destinatarios, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.citas = citas;
        this.clientes = clientes;
        this.notificaciones = notificaciones;
        this.plantillas = plantillas;
        this.destinatarios = destinatarios;
        this.zona = zona;
    }

    /** {@code tieneCanal}: false si el cliente no acepta WhatsApp ni tiene correo; no se le puede avisar. */
    public record Candidato(Cita cita, Cliente cliente, boolean yaAvisado, boolean tieneCanal) {
    }

    public record Resultado(int programados, List<Long> sinCanal) {
    }

    @Transactional(readOnly = true)
    public List<Candidato> candidatos(Long origenId, TipoPlantilla tipo) {
        Cita origen = origen(origenId, tipo);
        List<Cita> siguientes = siguientes(origen);
        Map<Long, Cliente> porId = clientes.findAllById(siguientes.stream().map(c -> c.getMascota().getClienteId())
                .distinct().toList()).stream().collect(Collectors.toMap(Cliente::getId, Function.identity()));
        Set<Long> avisadas = new HashSet<>(notificaciones.yaAvisadas(origenId, tipo));
        return siguientes.stream().map(c -> new Candidato(c, porId.get(c.getMascota().getClienteId()),
                avisadas.contains(c.getId()), destinatarios.principal(c).isPresent())).toList();
    }

    @Transactional
    public Resultado avisar(Long origenId, TipoPlantilla tipo, List<Long> citaIds, Integer retrasoMin) {
        Cita origen = origen(origenId, tipo);
        if (tipo == TipoPlantilla.RETRASO
                && (retrasoMin == null || retrasoMin < RETRASO_MINIMO || retrasoMin > RETRASO_MAXIMO)) {
            throw new ErrorNegocio(CodigoError.VALIDACION,
                    "Indica el retraso en minutos, entre %d y %d.".formatted(RETRASO_MINIMO, RETRASO_MAXIMO));
        }
        Set<Long> pedidas = new LinkedHashSet<>(citaIds);
        Map<Long, Cita> permitidas = siguientes(origen).stream()
                .collect(Collectors.toMap(Cita::getId, Function.identity()));
        if (pedidas.isEmpty() || !permitidas.keySet().containsAll(pedidas)) {
            throw new ErrorNegocio(CodigoError.VALIDACION,
                    "Elige clientes agendados después de esta cita, el mismo día y en la misma sede.");
        }
        PlantillaMensaje plantilla = plantillas.findByTipo(tipo).orElseThrow();
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        int programados = 0;
        List<Long> sinCanal = new ArrayList<>();
        for (Long id : pedidas) {
            Cita cita = permitidas.get(id);
            var destino = destinatarios.principal(cita);
            if (destino.isEmpty()) {
                sinCanal.add(id);
                continue;
            }
            notificaciones.save(Notificacion.aAgendado(id, plantilla, destino.get().canal(), destino.get().valor(),
                    ahora, origenId, tipo == TipoPlantilla.RETRASO ? retrasoMin : null));
            if (tipo == TipoPlantilla.RETRASO) {
                cita.avisarRetraso(retrasoMin);
            }
            programados++;
        }
        return new Resultado(programados, sinCanal);
    }

    private Cita origen(Long origenId, TipoPlantilla tipo) {
        if (!TIPOS.contains(tipo)) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "El aviso debe ser ADELANTAR_CITA o RETRASO.");
        }
        Cita origen = citas.findDetalleById(origenId).orElseThrow(() -> ErrorNegocio.noEncontrado("la cita"));
        boolean libero = EstadoCita.LIBERAN_CUPO.contains(origen.getEstado());
        if (tipo == TipoPlantilla.ADELANTAR_CITA && !libero) {
            throw new ErrorNegocio(CodigoError.CONFLICTO,
                    "Solo se ofrece la franja de una cita cancelada o en la que el cliente no asistió.");
        }
        if (tipo == TipoPlantilla.RETRASO && (libero || origen.getEstado() == EstadoCita.ENTREGADA)) {
            throw new ErrorNegocio(CodigoError.CONFLICTO, "Esta cita ya no está en curso: no puede causar un retraso.");
        }
        if (dia(origen.getInicio()).isBefore(LocalDate.now(zona))) {
            throw new ErrorNegocio(CodigoError.CONFLICTO, "La cita es de un día que ya pasó.");
        }
        return origen;
    }

    /** Citas confirmadas de la misma sede y el mismo día que empiezan después de la de origen y aún no empiezan. */
    private List<Cita> siguientes(Cita origen) {
        OffsetDateTime desde = dia(origen.getInicio()).atStartOfDay(zona).toOffsetDateTime();
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        return citas.entre(desde, desde.plusDays(1), origen.getSede().getId()).stream()
                .filter(c -> c.getEstado() == EstadoCita.CONFIRMADA && !c.getId().equals(origen.getId())
                        && c.getInicio().isAfter(origen.getInicio()) && c.getInicio().isAfter(ahora))
                .toList();
    }

    private LocalDate dia(OffsetDateTime instante) {
        return instante.atZoneSameInstant(zona).toLocalDate();
    }
}
