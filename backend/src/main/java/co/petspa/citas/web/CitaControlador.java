package co.petspa.citas.web;

import co.petspa.citas.dominio.Cita;
import co.petspa.citas.servicio.ConsultaCitas;
import co.petspa.citas.servicio.Cotizacion;
import co.petspa.citas.servicio.DisponibilidadServicio;
import co.petspa.citas.servicio.ReservaServicio;
import co.petspa.citas.web.CitaDto.CancelarPeticion;
import co.petspa.citas.web.CitaDto.CitaPeticion;
import co.petspa.citas.web.CitaDto.ReprogramarPeticion;
import co.petspa.citas.web.CitaDto.CitaRespuesta;
import co.petspa.citas.web.CitaDto.DisponibilidadRespuesta;
import co.petspa.citas.web.CitaDto.IndicacionesPeticion;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import java.net.URI;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CitaControlador {

    private final DisponibilidadServicio disponibilidad;
    private final ReservaServicio reservas;
    private final ConsultaCitas consulta;

    CitaControlador(DisponibilidadServicio disponibilidad, ReservaServicio reservas, ConsultaCitas consulta) {
        this.disponibilidad = disponibilidad;
        this.reservas = reservas;
        this.consulta = consulta;
    }

    @GetMapping("/api/v1/disponibilidad")
    DisponibilidadRespuesta disponibilidad(@AuthenticationPrincipal Jwt jwt, @RequestParam Long mascotaId,
            @RequestParam List<Long> servicioIds, @RequestParam Long sedeId,
            @RequestParam(required = false) LocalDate fecha) {
        if (servicioIds.isEmpty() || servicioIds.size() > 10) {
            throw new ErrorNegocio(CodigoError.VALIDACION, "Elige entre 1 y 10 servicios.");
        }
        UsuarioActual usuario = UsuarioActual.de(jwt);
        Mascota mascota = reservas.mascotaAgendable(usuario, mascotaId);
        Cotizacion cotizacion = disponibilidad.cotizar(mascota, servicioIds);
        LocalDateTime noAntesDe = disponibilidad.noAntesDe(usuario);
        if (fecha == null) {
            return new DisponibilidadRespuesta(cotizacion.duracionMin(), cotizacion.valorTotal().setScale(2),
                    disponibilidad.diasConCupo(sedeId, cotizacion.duracionMin(), noAntesDe), null);
        }
        boolean fueraDeRango = usuario.esCliente() && !disponibilidad.esVisible(fecha);
        List<OffsetDateTime> franjas = fueraDeRango ? List.of()
                : disponibilidad.franjas(sedeId, fecha, cotizacion.duracionMin(), noAntesDe).stream()
                        .map(t -> t.atZone(disponibilidad.zona()).toOffsetDateTime()).toList();
        return new DisponibilidadRespuesta(cotizacion.duracionMin(), cotizacion.valorTotal().setScale(2), null, franjas);
    }

    @PostMapping("/api/v1/citas")
    ResponseEntity<CitaRespuesta> reservar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CitaPeticion p) {
        Cita cita = reservas.reservar(UsuarioActual.de(jwt), new ReservaServicio.Peticion(p.mascotaId(),
                p.servicioIds(), p.sedeId(), p.inicio(), p.indicaciones(), p.canal()));
        Cita detalle = consulta.buscar(UsuarioActual.de(jwt), cita.getId());
        return ResponseEntity.created(URI.create("/api/v1/citas/" + cita.getId())).body(CitaRespuesta.de(detalle));
    }

    @GetMapping("/api/v1/citas")
    List<CitaRespuesta> listar(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) LocalDate desde,
            @RequestParam(required = false) LocalDate hasta, @RequestParam(required = false) Long sedeId) {
        return consulta.listar(UsuarioActual.de(jwt), desde, hasta, sedeId).stream().map(CitaRespuesta::de).toList();
    }

    @GetMapping("/api/v1/citas/{id}")
    CitaRespuesta detalle(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return CitaRespuesta.de(consulta.buscar(UsuarioActual.de(jwt), id));
    }

    /** HU-7: días u horas libres para mover la cita (con sus mismos servicios), sin contarla a ella misma. */
    @GetMapping("/api/v1/citas/{id}/disponibilidad")
    DisponibilidadRespuesta disponibilidadParaReprogramar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @RequestParam(required = false) Long sedeId, @RequestParam(required = false) LocalDate fecha) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        Cita cita = consulta.buscar(usuario, id);
        Long sede = sedeId == null ? cita.getSede().getId() : sedeId;
        int duracion = cita.getServicios().stream().mapToInt(s -> s.getDuracionMin()).sum();
        LocalDateTime noAntesDe = disponibilidad.noAntesDe(usuario);
        if (fecha == null) {
            return new DisponibilidadRespuesta(duracion, cita.getValorTotal().setScale(2),
                    disponibilidad.diasConCupo(sede, duracion, noAntesDe, cita.getId()), null);
        }
        boolean fueraDeRango = usuario.esCliente() && !disponibilidad.esVisible(fecha);
        List<OffsetDateTime> franjas = fueraDeRango ? List.of()
                : disponibilidad.franjas(sede, fecha, duracion, noAntesDe, cita.getId()).stream()
                        .map(t -> t.atZone(disponibilidad.zona()).toOffsetDateTime()).toList();
        return new DisponibilidadRespuesta(duracion, cita.getValorTotal().setScale(2), null, franjas);
    }

    @PostMapping("/api/v1/citas/{id}/reprogramar")
    CitaRespuesta reprogramar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody ReprogramarPeticion p) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        reservas.reprogramar(usuario, id, p.sedeId(), p.inicio());
        return CitaRespuesta.de(consulta.buscar(usuario, id));
    }

    @PostMapping("/api/v1/citas/{id}/cancelar")
    CitaRespuesta cancelar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody(required = false) CancelarPeticion p) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        reservas.cancelar(usuario, id, p == null ? null : p.motivo());
        return CitaRespuesta.de(consulta.buscar(usuario, id));
    }

    @PatchMapping("/api/v1/citas/{id}/indicaciones")
    CitaRespuesta cambiarIndicaciones(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody IndicacionesPeticion p) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        consulta.cambiarIndicaciones(usuario, id, p.indicaciones());
        return CitaRespuesta.de(consulta.buscar(usuario, id));
    }
}
