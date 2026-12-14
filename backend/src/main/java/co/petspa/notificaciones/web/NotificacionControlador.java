package co.petspa.notificaciones.web;

import co.petspa.notificaciones.dominio.CanalNotificacion;
import co.petspa.notificaciones.dominio.EstadoNotificacion;
import co.petspa.notificaciones.dominio.EstadoPlantilla;
import co.petspa.notificaciones.dominio.Notificacion;
import co.petspa.notificaciones.dominio.PlantillaMensaje;
import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.servicio.AvisosServicio;
import co.petspa.notificaciones.servicio.CanalMensajeria.EstadoCanal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.stream.IntStream;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Plantillas y estado del canal (ADMIN, HU-15); avisos de una cita, reintento y envío manual (personal). */
@RestController
class NotificacionControlador {

    private final AvisosServicio avisos;

    NotificacionControlador(AvisosServicio avisos) {
        this.avisos = avisos;
    }

    record VariableRespuesta(int posicion, String nombre, String descripcion) {
    }

    record PlantillaRespuesta(TipoPlantilla tipo, String nombreMeta, String idioma, String texto,
            EstadoPlantilla estadoMeta, List<VariableRespuesta> variables) {

        static PlantillaRespuesta de(PlantillaMensaje p) {
            var vars = p.getTipo().variables();
            return new PlantillaRespuesta(p.getTipo(), p.getNombreMeta(), p.getIdioma(), p.getTexto(),
                    p.getEstadoMeta(), IntStream.range(0, vars.size())
                            .mapToObj(i -> new VariableRespuesta(i + 1, vars.get(i).name(), vars.get(i).descripcion()))
                            .toList());
        }
    }

    record PlantillaPeticion(
            @NotBlank(message = "Escribe el nombre de la plantilla en Meta")
            @Pattern(regexp = "[a-z0-9_]{1,512}", message = "Solo minúsculas, números y guion bajo, como en Meta")
            String nombreMeta,
            @NotBlank(message = "Indica el idioma") @Pattern(regexp = "[a-z]{2}(_[A-Z]{2})?",
                    message = "Código de idioma de Meta, por ejemplo es o es_MX") String idioma,
            @NotBlank(message = "Escribe el texto") @Size(max = 1024, message = "Máximo 1024 caracteres") String texto,
            @NotNull(message = "Indica el estado en Meta") EstadoPlantilla estadoMeta) {
    }

    record NotificacionRespuesta(Long id, TipoPlantilla tipo, CanalNotificacion canal, EstadoNotificacion estado,
            OffsetDateTime programadaPara, OffsetDateTime enviadaEn, int intentos, String error) {

        static NotificacionRespuesta de(Notificacion n) {
            return new NotificacionRespuesta(n.getId(), n.getTipo(), n.getCanal(), n.getEstado(), n.getProgramadaPara(),
                    n.getEnviadaEn(), n.getIntentos(), n.getError());
        }
    }

    record EnlaceRespuesta(String enlace) {
    }

    @GetMapping("/api/v1/plantillas")
    List<PlantillaRespuesta> plantillas() {
        return avisos.plantillas().stream().map(PlantillaRespuesta::de).toList();
    }

    /** Si cambia el texto, el nombre o el idioma, la plantilla vuelve a BORRADOR: hay que registrarla otra vez en Meta. */
    @PutMapping("/api/v1/plantillas/{tipo}")
    PlantillaRespuesta actualizar(@PathVariable TipoPlantilla tipo, @Valid @RequestBody PlantillaPeticion p) {
        return PlantillaRespuesta.de(avisos.actualizarPlantilla(tipo, p.nombreMeta(), p.idioma(), p.texto(),
                p.estadoMeta()));
    }

    @GetMapping("/api/v1/notificaciones/canal")
    EstadoCanal canal() {
        return avisos.estadoCanal();
    }

    @GetMapping("/api/v1/citas/{id}/notificaciones")
    List<NotificacionRespuesta> deCita(@PathVariable Long id) {
        return avisos.deCita(id).stream().map(NotificacionRespuesta::de).toList();
    }

    @PostMapping("/api/v1/notificaciones/{id}/reintentar")
    NotificacionRespuesta reintentar(@PathVariable Long id) {
        return NotificacionRespuesta.de(avisos.reintentar(id));
    }

    @GetMapping("/api/v1/notificaciones/{id}/enlace-manual")
    EnlaceRespuesta enlaceManual(@PathVariable Long id) {
        return new EnlaceRespuesta(avisos.enlaceManual(id));
    }
}
