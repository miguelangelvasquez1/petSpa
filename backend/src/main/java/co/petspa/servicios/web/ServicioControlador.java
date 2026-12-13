package co.petspa.servicios.web;

import co.petspa.compartido.errores.CodigoError;
import co.petspa.compartido.errores.ErrorNegocio;
import co.petspa.compartido.seguridad.Rol;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.servicios.dominio.Servicio;
import co.petspa.servicios.servicio.CatalogoServicio;
import co.petspa.servicios.web.ServicioDto.EstadoPeticion;
import co.petspa.servicios.web.ServicioDto.ServicioPeticion;
import co.petspa.servicios.web.ServicioDto.ServicioRespuesta;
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
@RequestMapping("/api/v1/servicios")
class ServicioControlador {

    private final CatalogoServicio catalogo;

    ServicioControlador(CatalogoServicio catalogo) {
        this.catalogo = catalogo;
    }

    /** Público. Ver los inactivos es solo para ADMIN. */
    @GetMapping
    List<ServicioRespuesta> listar(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "false") boolean incluirInactivos) {
        if (incluirInactivos && (jwt == null || UsuarioActual.de(jwt).rol() != Rol.ADMIN)) {
            throw new ErrorNegocio(CodigoError.SIN_PERMISO, "Solo el administrador ve los servicios inactivos.");
        }
        return catalogo.listar(incluirInactivos).stream().map(ServicioRespuesta::de).toList();
    }

    @PostMapping
    ResponseEntity<ServicioRespuesta> crear(@Valid @RequestBody ServicioPeticion p) {
        Servicio servicio = catalogo.crear(p.nombre(), p.descripcion(), p.precios());
        return ResponseEntity.created(URI.create("/api/v1/servicios/" + servicio.getId()))
                .body(ServicioRespuesta.de(servicio));
    }

    @PutMapping("/{id}")
    ServicioRespuesta actualizar(@PathVariable Long id, @Valid @RequestBody ServicioPeticion p) {
        return ServicioRespuesta.de(catalogo.actualizar(id, p.nombre(), p.descripcion(), p.precios()));
    }

    @PatchMapping("/{id}/estado")
    ServicioRespuesta cambiarEstado(@PathVariable Long id, @Valid @RequestBody EstadoPeticion p) {
        return ServicioRespuesta.de(catalogo.cambiarEstado(id, p.activo()));
    }
}
