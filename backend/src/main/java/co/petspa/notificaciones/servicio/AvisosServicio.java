package co.petspa.notificaciones.servicio;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.repositorio.CitaRepositorio;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.EstadoPlantilla;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.repositorio.NotificacionRepositorio;
import co.petspa.notificaciones.repositorio.PlantillaRepositorio;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Plantillas (HU-15) y seguimiento de los avisos de una cita desde la agenda (HU-9, HU-12). */
@Service
public class AvisosServicio {

    private final PlantillaRepositorio plantillas;
    private final NotificacionRepositorio notificaciones;
    private final CitaRepositorio citas;
    private final Redaccion redaccion;
    private final Destinatarios destinatarios;
    private final CanalMensajeria mensajeria;
    private final ZoneId zona;

    AvisosServicio(PlantillaRepositorio plantillas, NotificacionRepositorio notificaciones, CitaRepositorio citas,
            Redaccion redaccion, Destinatarios destinatarios, CanalMensajeria mensajeria,
            @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.plantillas = plantillas;
        this.notificaciones = notificaciones;
        this.citas = citas;
        this.redaccion = redaccion;
        this.destinatarios = destinatarios;
        this.mensajeria = mensajeria;
        this.zona = zona;
    }

    @Transactional(readOnly = true)
    public List<PlantillaMensaje> plantillas() {
        return plantillas.findAllByOrderById();
    }

    @Transactional
    public PlantillaMensaje actualizarPlantilla(TipoPlantilla tipo, String nombreMeta, String idioma, String texto,
            EstadoPlantilla estado) {
        Redaccion.validar(tipo, texto);
        PlantillaMensaje plantilla = plantillas.findByTipo(tipo).orElseThrow(() -> ErrorNegocio.noEncontrado(
                "la plantilla"));
        plantilla.actualizar(nombreMeta.strip(), idioma.strip(), texto.strip(), estado);
        return plantillas.saveAndFlush(plantilla);
    }

    public CanalMensajeria.EstadoCanal estadoCanal() {
        return mensajeria.estado();
    }

    @Transactional(readOnly = true)
    public List<Notificacion> deCita(Long citaId) {
        citas.findById(citaId).orElseThrow(() -> ErrorNegocio.noEncontrado("la cita"));
        return notificaciones.findByCitaIdOrderByIdDesc(citaId);
    }

    /** Vuelve a poner en cola un aviso fallido; sale en la próxima ejecución del cron. */
    @Transactional
    public Notificacion reintentar(Long id) {
        Notificacion n = notificaciones.findById(id).orElseThrow(() -> ErrorNegocio.noEncontrado("el aviso"));
        if (n.getEstado() != EstadoNotificacion.FALLIDA) {
            throw new ErrorNegocio(CodigoError.CONFLICTO, "Solo se puede reintentar un aviso fallido.");
        }
        n.reintentar(OffsetDateTime.now(zona));
        return n;
    }

    /** Enlace wa.me con el texto del aviso, para enviarlo a mano desde el celular del negocio. */
    @Transactional(readOnly = true)
    public String enlaceManual(Long id) {
        Notificacion n = notificaciones.findConPlantillaById(id)
                .orElseThrow(() -> ErrorNegocio.noEncontrado("el aviso"));
        Cita cita = citas.findDetalleById(n.getCitaId()).orElseThrow();
        String telefono = destinatarios.telefono(cita).orElseThrow(() -> ErrorNegocio.noEncontrado("el cliente"));
        String texto = n.getTexto() != null ? n.getTexto() : redaccion.redactar(n.getPlantilla(), cita).texto();
        return "https://wa.me/" + telefono.replace("+", "") + "?text="
                + URLEncoder.encode(texto, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
