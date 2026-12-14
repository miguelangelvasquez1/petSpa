package co.petspa.notificaciones.servicio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.notificaciones.dominio.CanalNotificacion;
import co.petspa.notificaciones.dominio.EstadoPlantilla;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import co.petspa.notificaciones.servicio.CanalMensajeria.EnvioFallido;
import co.petspa.notificaciones.servicio.CanalMensajeria.Mensaje;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Envía los avisos vencidos del outbox (lo dispara el cron cada 5 min). Cada aviso va en su propia transacción y
 * bloqueado con SKIP LOCKED, así dos ejecuciones simultáneas no envían el mismo aviso. Fallas pasajeras se reintentan
 * hasta 3 veces; si el WhatsApp falla del todo, se programa el mismo aviso por correo (HU-9 escenario 4) y la agenda
 * del día lo muestra para avisar a mano (HU-12 escenario 5).
 */
@Service
public class DespachadorAvisos {

    private static final Logger log = LoggerFactory.getLogger(DespachadorAvisos.class);
    private static final int LOTE = 50;

    private final NotificacionRepositorio notificaciones;
    private final CitaRepositorio citas;
    private final Redaccion redaccion;
    private final CanalMensajeria mensajeria;
    private final CorreoAvisos correo;
    private final Destinatarios destinatarios;
    private final TransactionTemplate transaccion;
    private final ZoneId zona;

    DespachadorAvisos(NotificacionRepositorio notificaciones, CitaRepositorio citas, Redaccion redaccion,
            CanalMensajeria mensajeria, CorreoAvisos correo, Destinatarios destinatarios,
            PlatformTransactionManager transacciones, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.notificaciones = notificaciones;
        this.citas = citas;
        this.redaccion = redaccion;
        this.mensajeria = mensajeria;
        this.correo = correo;
        this.destinatarios = destinatarios;
        this.transaccion = new TransactionTemplate(transacciones);
        this.zona = zona;
    }

    public enum Desenlace {
        ENVIADA, REINTENTO, FALLIDA, CANCELADA
    }

    public record Resumen(int enviadas, int reintentos, int fallidas, int canceladas) {
    }

    public Resumen ejecutar() {
        int[] cuenta = new int[Desenlace.values().length];
        for (int i = 0; i < LOTE; i++) {
            Desenlace d = transaccion.execute(s -> procesarSiguiente());
            if (d == null) {
                break;
            }
            cuenta[d.ordinal()]++;
        }
        Resumen r = new Resumen(cuenta[0], cuenta[1], cuenta[2], cuenta[3]);
        if (r.enviadas() + r.reintentos() + r.fallidas() + r.canceladas() > 0) {
            log.info("Avisos procesados: {}", r);
        }
        return r;
    }

    private Desenlace procesarSiguiente() {
        OffsetDateTime ahora = OffsetDateTime.now(zona);
        return notificaciones.siguientePorEnviar(ahora).map(n -> procesar(n, ahora)).orElse(null);
    }

    private Desenlace procesar(Notificacion n, OffsetDateTime ahora) {
        Cita cita = citas.findDetalleById(n.getCitaId()).orElseThrow();
        if (!vigente(n.getTipo(), cita.getEstado())) {
            n.cancelar();
            return Desenlace.CANCELADA;
        }
        Redaccion.Redactado r;
        try {
            r = redaccion.redactar(n.getPlantilla(), cita);
        } catch (ErrorNegocio e) {
            // Falta un parámetro o la plantilla quedó mal: reintentar no lo arregla.
            n.fallo(e.getMessage(), null, false, ahora);
            return Desenlace.FALLIDA;
        }
        try {
            if (n.getCanal() == CanalNotificacion.EMAIL) {
                correo.enviar(n.getDestino(), n.getTipo().asunto(), r.texto());
                n.enviada(null, r.texto(), ahora);
            } else {
                if (mensajeria.exigePlantillaVigente() && n.getPlantilla().getEstadoMeta() != EstadoPlantilla.VIGENTE) {
                    throw new EnvioFallido("La plantilla " + n.getPlantilla().getNombreMeta()
                            + " no está vigente en Meta.", false);
                }
                String id = mensajeria.enviar(new Mensaje(n.getDestino(), n.getPlantilla().getNombreMeta(),
                        n.getPlantilla().getIdioma(), r.parametros(), r.texto()));
                n.enviada(id, r.texto(), ahora);
            }
            return Desenlace.ENVIADA;
        } catch (EnvioFallido e) {
            return falla(n, cita, e.getMessage(), r.texto(), e.reintentable(), ahora);
        } catch (MailException e) {
            return falla(n, cita, "No se pudo enviar el correo (" + e.getClass().getSimpleName() + ").", r.texto(),
                    true, ahora);
        }
    }

    private Desenlace falla(Notificacion n, Cita cita, String error, String texto, boolean reintentable,
            OffsetDateTime ahora) {
        if (!n.fallo(error, texto, reintentable, ahora)) {
            return Desenlace.REINTENTO;
        }
        respaldoPorCorreo(n, cita, ahora);
        return Desenlace.FALLIDA;
    }

    /** Un WhatsApp que no salió se programa por correo si el cliente tiene cuenta (REQ-8). */
    void respaldoPorCorreo(Notificacion n, Cita cita, OffsetDateTime ahora) {
        if (n.getCanal() == CanalNotificacion.EMAIL) {
            return;
        }
        destinatarios.correo(cita).ifPresent(d -> notificaciones.save(
                new Notificacion(cita.getId(), n.getPlantilla(), d.canal(), d.valor(), ahora)));
    }

    /** Un aviso que ya no aplica (la cita cambió de estado) se cancela en vez de enviarse. */
    private static boolean vigente(TipoPlantilla tipo, EstadoCita estado) {
        return switch (tipo) {
            case CONFIRMACION, RECORDATORIO, ADELANTAR_CITA -> estado == EstadoCita.CONFIRMADA;
            case MASCOTA_LISTA, SEGUNDO_AVISO -> estado == EstadoCita.LISTA_PARA_RECOGER;
        };
    }
}
