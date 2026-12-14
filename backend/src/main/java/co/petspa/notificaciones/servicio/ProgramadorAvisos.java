package co.petspa.notificaciones.servicio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.citas.servicio.CitaEvento;
import co.petspa.configuracion.dominio.ClaveParametro;
import co.petspa.configuracion.servicio.Parametros;
import co.petspa.configuracion.servicio.ParametrosCambiados;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import co.petspa.notificaciones.repositorio.PlantillaRepositorio;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Escribe los avisos en el outbox en la misma transacción del cambio de la cita (HU-9, HU-12):
 * <ul>
 * <li>Reserva: CONFIRMACION ya y RECORDATORIO ANTICIPACION_RECORDATORIO_H horas antes, si aún hay tiempo.</li>
 * <li>Reprogramación: se cancelan los pendientes y se programan de nuevo para la nueva hora.</li>
 * <li>Cancelación, no asistió o entrega: se cancelan los pendientes.</li>
 * <li>Lista para recoger: MASCOTA_LISTA ya y SEGUNDO_AVISO al vencer PLAZO_RECOGIDA_MIN (una sola vez).</li>
 * </ul>
 * Un parámetro pendiente no impide el cambio de la cita: solo deja de programarse el aviso que lo necesita.
 */
@Component
class ProgramadorAvisos {

    private static final Logger log = LoggerFactory.getLogger(ProgramadorAvisos.class);

    private final NotificacionRepositorio notificaciones;
    private final PlantillaRepositorio plantillas;
    private final CitaRepositorio citas;
    private final Destinatarios destinatarios;
    private final Parametros parametros;
    private final ZoneId zona;

    ProgramadorAvisos(NotificacionRepositorio notificaciones, PlantillaRepositorio plantillas, CitaRepositorio citas,
            Destinatarios destinatarios, Parametros parametros, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.notificaciones = notificaciones;
        this.plantillas = plantillas;
        this.citas = citas;
        this.destinatarios = destinatarios;
        this.parametros = parametros;
        this.zona = zona;
    }

    @EventListener
    void alCambiarCita(CitaEvento evento) {
        Cita cita = citas.findDetalleById(evento.citaId()).orElseThrow();
        OffsetDateTime ahora = ahora();
        switch (evento.tipo()) {
            case RESERVADA -> {
                programar(cita, TipoPlantilla.CONFIRMACION, ahora);
                programarRecordatorio(cita, ahora);
            }
            case REPROGRAMADA -> {
                cancelarPendientes(cita.getId());
                programar(cita, TipoPlantilla.CONFIRMACION, ahora);
                programarRecordatorio(cita, ahora);
            }
            case CANCELADA, NO_ASISTIO, ENTREGADA -> cancelarPendientes(cita.getId());
            case LISTA_PARA_RECOGER -> {
                programar(cita, TipoPlantilla.MASCOTA_LISTA, ahora);
                programarSegundoAviso(cita, ahora);
            }
        }
    }

    /** Si cambian la anticipación del recordatorio o el plazo de recogida, los avisos pendientes se recalculan. */
    @EventListener
    void alCambiarParametros(ParametrosCambiados evento) {
        OffsetDateTime ahora = ahora();
        if (evento.claves().contains(ClaveParametro.ANTICIPACION_RECORDATORIO_H)) {
            notificaciones.findByTipoAndEstado(TipoPlantilla.RECORDATORIO, EstadoNotificacion.PROGRAMADA)
                    .forEach(Notificacion::cancelar);
            citas.findByEstadoAndInicioAfter(EstadoCita.CONFIRMADA, ahora).stream()
                    .filter(c -> !yaSalio(c.getId(), TipoPlantilla.RECORDATORIO))
                    .forEach(c -> programarRecordatorio(c, ahora));
        }
        if (evento.claves().contains(ClaveParametro.PLAZO_RECOGIDA_MIN)) {
            notificaciones.findByTipoAndEstado(TipoPlantilla.SEGUNDO_AVISO, EstadoNotificacion.PROGRAMADA)
                    .forEach(Notificacion::cancelar);
            citas.findByEstado(EstadoCita.LISTA_PARA_RECOGER).stream()
                    .filter(c -> !yaSalio(c.getId(), TipoPlantilla.SEGUNDO_AVISO))
                    .forEach(c -> programarSegundoAviso(c, ahora));
        }
    }

    private void programarRecordatorio(Cita cita, OffsetDateTime ahora) {
        Optional<Integer> horas = parametros.entero(ClaveParametro.ANTICIPACION_RECORDATORIO_H);
        if (horas.isEmpty()) {
            log.warn("Recordatorio de la cita {} sin programar: falta ANTICIPACION_RECORDATORIO_H", cita.getId());
            return;
        }
        OffsetDateTime cuando = cita.getInicio().minusHours(horas.get());
        // Si se agenda dentro de la ventana del recordatorio, la confirmación ya cumple ese papel.
        if (cuando.isAfter(ahora)) {
            programar(cita, TipoPlantilla.RECORDATORIO, cuando);
        }
    }

    private void programarSegundoAviso(Cita cita, OffsetDateTime ahora) {
        Optional<Integer> minutos = parametros.entero(ClaveParametro.PLAZO_RECOGIDA_MIN);
        if (minutos.isEmpty()) {
            log.warn("Segundo aviso de la cita {} sin programar: falta PLAZO_RECOGIDA_MIN", cita.getId());
            return;
        }
        OffsetDateTime cuando = cita.getHoraLista().plusMinutes(minutos.get());
        programar(cita, TipoPlantilla.SEGUNDO_AVISO, cuando.isBefore(ahora) ? ahora : cuando);
    }

    private void programar(Cita cita, TipoPlantilla tipo, OffsetDateTime cuando) {
        var plantilla = plantillas.findByTipo(tipo).orElseThrow();
        destinatarios.principal(cita).ifPresentOrElse(
                d -> notificaciones.save(new Notificacion(cita.getId(), plantilla, d.canal(), d.valor(), cuando)),
                () -> log.info("Cita {} sin canal para avisar ({}): el cliente no acepta WhatsApp ni tiene correo",
                        cita.getId(), tipo));
    }

    private boolean yaSalio(Long citaId, TipoPlantilla tipo) {
        return notificaciones.existsByCitaIdAndTipoAndEstadoIn(citaId, tipo, EstadoNotificacion.SALIERON);
    }

    private void cancelarPendientes(Long citaId) {
        notificaciones.findByCitaIdAndEstado(citaId, EstadoNotificacion.PROGRAMADA).forEach(Notificacion::cancelar);
    }

    private OffsetDateTime ahora() {
        return OffsetDateTime.now(zona);
    }
}
