package co.petspa.agenda.web;

import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.servicio.TrabajadorServicio;
import co.petspa.agenda.web.AgendaDto.AsignacionRespuesta;
import co.petspa.agenda.web.AgendaDto.DiasPeticion;
import co.petspa.agenda.web.AgendaDto.EstadoPeticion;
import co.petspa.agenda.web.AgendaDto.GroomerPeticion;
import co.petspa.agenda.web.AgendaDto.GroomerRespuesta;
import co.petspa.agenda.web.AgendaDto.GroomerResumen;
import co.petspa.agenda.web.AgendaDto.SemanaPeticion;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
class TrabajadorControlador {

    private final TrabajadorServicio trabajadores;

    TrabajadorControlador(TrabajadorServicio trabajadores) {
        this.trabajadores = trabajadores;
    }

    /** Personal. El correo solo se muestra al administrador. */
    @GetMapping("/api/v1/groomers")
    List<?> listar(@AuthenticationPrincipal Jwt jwt) {
        boolean admin = UsuarioActual.de(jwt).rol() == Rol.ADMIN;
        return trabajadores.listar().stream()
                .map(g -> admin ? GroomerRespuesta.de(g) : GroomerResumen.de(g)).toList();
    }

    @PostMapping("/api/v1/groomers")
    ResponseEntity<GroomerRespuesta> crear(@Valid @RequestBody GroomerPeticion p) {
        Groomer groomer = trabajadores.crear(p.nombre(), p.email(), p.passwordInicial());
        return ResponseEntity.created(URI.create("/api/v1/groomers/" + groomer.getId()))
                .body(GroomerRespuesta.de(groomer));
    }

    @PatchMapping("/api/v1/groomers/{id}/estado")
    GroomerRespuesta cambiarEstado(@PathVariable Long id, @Valid @RequestBody EstadoPeticion p) {
        return GroomerRespuesta.de(trabajadores.cambiarEstado(id, p.activo()));
    }

    @GetMapping("/api/v1/asignaciones")
    List<AsignacionRespuesta> asignaciones() {
        return trabajadores.asignaciones().stream().map(AsignacionRespuesta::de).toList();
    }

    @PutMapping("/api/v1/asignaciones")
    List<AsignacionRespuesta> definirDias(@Valid @RequestBody DiasPeticion p) {
        return trabajadores.definirDias(p.dias(), p.bloques()).stream().map(AsignacionRespuesta::de).toList();
    }

    @PutMapping("/api/v1/groomers/{id}/asignaciones")
    List<AsignacionRespuesta> definirSemana(@PathVariable Long id, @Valid @RequestBody SemanaPeticion p) {
        return trabajadores.definirSemana(id, p.tramos()).stream().map(AsignacionRespuesta::de).toList();
    }
}
