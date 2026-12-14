package co.petspa.citas.web;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.servicio.HistorialServicio;
import co.petspa.citas.web.CitaDto.GroomerCita;
import co.petspa.citas.web.CitaDto.SedeCita;
import co.petspa.citas.web.CitaDto.ServicioCita;
import co.petspa.clientes.dominio.Alerta;
import co.petspa.clientes.dominio.CambioAlerta;
import co.petspa.clientes.dominio.Observacion;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.net.URI;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** HU-10 y HU-18: historial, observaciones y registro de alertas de la mascota. Solo personal (Ley 1581). */
@RestController
class HistorialControlador {

    private final HistorialServicio historial;

    HistorialControlador(HistorialServicio historial) {
        this.historial = historial;
    }

    record ObservacionPeticion(
            @NotBlank(message = "Escribe la observación")
            @Size(max = Observacion.MAXIMO, message = "Máximo 1000 caracteres") String texto,
            /** Opcional: la cita atendida a la que se refiere. */
            Long citaId) {
    }

    record ObservacionRespuesta(Long id, Long citaId, String texto, String autor, OffsetDateTime fecha) {

        static ObservacionRespuesta de(Observacion o, Map<Long, String> autores) {
            return new ObservacionRespuesta(o.getId(), o.getCitaId(), o.getTexto(), autores.get(o.getAutorId()),
                    o.getCreadoEn());
        }
    }

    /** {@code activa}: si se marcó (true) o se quitó (false). */
    record CambioAlertaRespuesta(Alerta alerta, String etiqueta, boolean activa, String autor, OffsetDateTime fecha) {

        static CambioAlertaRespuesta de(CambioAlerta c, Map<Long, String> autores) {
            return new CambioAlertaRespuesta(c.getAlerta(), c.getAlerta().etiqueta(), c.isActiva(),
                    autores.get(c.getAutorId()), c.getCreadoEn());
        }
    }

    record CitaHistorial(Long id, String codigo, EstadoCita estado, OffsetDateTime inicio, SedeCita sede,
            GroomerCita groomer, List<ServicioCita> servicios, BigDecimal valorTotal, String indicaciones,
            String motivoCancelacion, List<ObservacionRespuesta> observaciones) {

        static CitaHistorial de(Cita c, List<ObservacionRespuesta> observaciones) {
            return new CitaHistorial(c.getId(), c.getCodigo(), c.getEstado(), c.getInicio(),
                    new SedeCita(c.getSede().getId(), c.getSede().getNombre(), c.getSede().getDireccion()),
                    c.getGroomer() == null ? null : new GroomerCita(c.getGroomer().getId(), c.getGroomer().getNombre()),
                    c.getServicios().stream().map(ServicioCita::de).toList(), c.getValorTotal().setScale(2),
                    c.getIndicaciones(), c.getMotivoCancelacion(),
                    observaciones.stream().filter(o -> c.getId().equals(o.citaId())).toList());
        }
    }

    /** Citas de la más reciente a la más antigua; las observaciones sin cita van en {@code observacionesGenerales}. */
    record HistorialRespuesta(Long mascotaId, List<CitaHistorial> citas, List<ObservacionRespuesta> observacionesGenerales,
            List<CambioAlertaRespuesta> cambiosAlerta) {
    }

    @GetMapping("/api/v1/mascotas/{id}/historial")
    HistorialRespuesta historial(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        HistorialServicio.Historial h = historial.historial(UsuarioActual.de(jwt), id);
        List<ObservacionRespuesta> notas = h.observaciones().stream()
                .map(o -> ObservacionRespuesta.de(o, h.autores())).toList();
        List<Long> citaIds = h.citas().stream().map(Cita::getId).toList();
        return new HistorialRespuesta(id, h.citas().stream().map(c -> CitaHistorial.de(c, notas)).toList(),
                notas.stream().filter(o -> o.citaId() == null || !citaIds.contains(o.citaId())).toList(),
                h.cambiosAlerta().stream().map(c -> CambioAlertaRespuesta.de(c, h.autores())).toList());
    }

    @PostMapping("/api/v1/mascotas/{id}/observaciones")
    ResponseEntity<ObservacionRespuesta> observar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody ObservacionPeticion p) {
        HistorialServicio.Registrada r = historial.observar(UsuarioActual.de(jwt), id, p.citaId(), p.texto());
        Observacion o = r.observacion();
        return ResponseEntity.created(URI.create("/api/v1/mascotas/" + id + "/historial"))
                .body(new ObservacionRespuesta(o.getId(), o.getCitaId(), o.getTexto(), r.autor(), o.getCreadoEn()));
    }
}
