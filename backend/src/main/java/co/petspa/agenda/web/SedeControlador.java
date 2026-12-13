package co.petspa.agenda.web;

import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.servicio.SedeServicio;
import co.petspa.agenda.web.AgendaDto.EstadoPeticion;
import co.petspa.agenda.web.AgendaDto.HorariosPeticion;
import co.petspa.agenda.web.AgendaDto.SedePeticion;
import co.petspa.agenda.web.AgendaDto.SedeRespuesta;
import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.Rol;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/sedes")
class SedeControlador {

    private final SedeServicio sedes;

    SedeControlador(SedeServicio sedes) {
        this.sedes = sedes;
    }

    /** Cualquier usuario con sesión (el cliente elige sede al agendar). Ver las inactivas es solo para ADMIN. */
    @GetMapping
    List<SedeRespuesta> listar(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "false") boolean incluirInactivas) {
        if (incluirInactivas && UsuarioActual.de(jwt).rol() != Rol.ADMIN) {
            throw new ErrorNegocio(CodigoError.SIN_PERMISO, "Solo el administrador ve las sedes inactivas.");
        }
        return sedes.listar(incluirInactivas).stream().map(SedeRespuesta::de).toList();
    }

    @PostMapping
    ResponseEntity<SedeRespuesta> crear(@Valid @RequestBody SedePeticion p) {
        Sede sede = sedes.crear(p.nombre(), p.direccion());
        return ResponseEntity.created(URI.create("/api/v1/sedes/" + sede.getId())).body(SedeRespuesta.de(sede));
    }

    @PutMapping("/{id}")
    SedeRespuesta actualizar(@PathVariable Long id, @Valid @RequestBody SedePeticion p) {
        return SedeRespuesta.de(sedes.actualizar(id, p.nombre(), p.direccion()));
    }

    @PatchMapping("/{id}/estado")
    SedeRespuesta cambiarEstado(@PathVariable Long id, @Valid @RequestBody EstadoPeticion p) {
        return SedeRespuesta.de(sedes.cambiarEstado(id, p.activo()));
    }

    @PutMapping("/{id}/horarios")
    SedeRespuesta definirHorarios(@PathVariable Long id, @Valid @RequestBody HorariosPeticion p) {
        return SedeRespuesta.de(sedes.definirHorarios(id, p.semana()));
    }
}
