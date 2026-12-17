package co.petspa.notificaciones.web;

import co.petspa.agenda.servicio.RetrasoServicio.TurnoHoy;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.notificaciones.servicio.RetrasoTrabajador;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** «Voy tarde»: retrasos de hoy de los trabajadores. Solo personal (datos de contacto, Ley 1581). */
@RestController
@RequestMapping("/api/v1/retrasos")
class RetrasoControlador {

    private final RetrasoTrabajador retrasos;

    RetrasoControlador(RetrasoTrabajador retrasos) {
        this.retrasos = retrasos;
    }

    /** {@code retrasoId} y {@code llegada}: el retraso ya registrado en ese turno, o null. */
    record TurnoRespuesta(Long groomerId, String groomerNombre, Long sedeId, String sedeNombre, LocalTime desde,
            LocalTime hasta, Long retrasoId, LocalTime llegada) {

        static TurnoRespuesta de(TurnoHoy t) {
            return new TurnoRespuesta(t.groomer().getId(), t.groomer().getNombre(), t.sede().getId(),
                    t.sede().getNombre(), t.desde(), t.hasta(), t.retraso() == null ? null : t.retraso().getId(),
                    t.retraso() == null ? null : t.retraso().getHoraFin());
        }
    }

    record AfectadaRespuesta(Long citaId, String codigo, OffsetDateTime inicio, String mascota, String cliente,
            String telefono, int retrasoMin, boolean yaAvisado, boolean tieneCanal) {

        static AfectadaRespuesta de(RetrasoTrabajador.Afectada a) {
            return new AfectadaRespuesta(a.cita().getId(), a.cita().getCodigo(), a.cita().getInicio(),
                    a.cita().getMascota().getNombre(), a.cliente().getNombre(), a.cliente().getTelefono(),
                    a.retrasoMin(), a.yaAvisado(), a.tieneCanal());
        }
    }

    record RetrasoPeticion(
            @NotNull(message = "Elige el trabajador") Long groomerId,
            @NotNull(message = "Elige la sede") Long sedeId,
            @NotNull(message = "Indica la hora de llegada") LocalTime llegada,
            @NotNull(message = "Indica a quién avisar")
            @Size(max = 100, message = "Máximo 100 clientes") List<@NotNull(message = "Cita vacía") Long> citaIds) {
    }

    /** El trabajador recibe sus turnos; el administrador, los de todos. */
    @GetMapping("/turnos")
    List<TurnoRespuesta> turnos(@AuthenticationPrincipal Jwt jwt) {
        return retrasos.turnos(UsuarioActual.de(jwt)).stream().map(TurnoRespuesta::de).toList();
    }

    @GetMapping("/afectadas")
    List<AfectadaRespuesta> afectadas(@AuthenticationPrincipal Jwt jwt, @RequestParam Long groomerId,
            @RequestParam Long sedeId, @RequestParam LocalTime llegada) {
        return retrasos.afectadas(UsuarioActual.de(jwt), groomerId, sedeId, llegada).stream()
                .map(AfectadaRespuesta::de).toList();
    }

    @PostMapping
    RetrasoTrabajador.Resultado registrar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RetrasoPeticion p) {
        return retrasos.registrar(UsuarioActual.de(jwt), p.groomerId(), p.sedeId(), p.llegada(), p.citaIds());
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> quitar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        retrasos.quitar(UsuarioActual.de(jwt), id);
        return ResponseEntity.noContent().build();
    }
}
