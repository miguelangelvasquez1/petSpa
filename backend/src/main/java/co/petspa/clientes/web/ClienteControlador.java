package co.petspa.clientes.web;

import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.servicio.ClienteServicio;
import co.petspa.clientes.web.ClienteDto.AlertasClientePeticion;
import co.petspa.clientes.web.ClienteDto.ClientePeticion;
import co.petspa.clientes.web.ClienteDto.ClienteRespuesta;
import co.petspa.clientes.web.ClienteDto.PerfilPeticion;
import co.petspa.clientes.web.ClienteDto.PerfilRespuesta;
import co.petspa.compartido.seguridad.UsuarioActual;
import co.petspa.compartido.web.Pagina;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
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
@RequestMapping("/api/v1/clientes")
class ClienteControlador {

    private static final int MAXIMO_POR_PAGINA = 100;

    private final ClienteServicio clientes;

    ClienteControlador(ClienteServicio clientes) {
        this.clientes = clientes;
    }

    @GetMapping("/yo")
    PerfilRespuesta miPerfil(@AuthenticationPrincipal Jwt jwt) {
        return PerfilRespuesta.de(clientes.deUsuario(UsuarioActual.de(jwt).id()));
    }

    @PutMapping("/yo")
    PerfilRespuesta actualizarMiPerfil(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PerfilPeticion p) {
        return PerfilRespuesta.de(clientes.actualizarPerfil(UsuarioActual.de(jwt).id(), p.nombre(), p.telefono(),
                p.direccion(), p.aceptaWhatsapp()));
    }

    @GetMapping
    Pagina<ClienteRespuesta> buscar(@RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        PageRequest pagina = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, MAXIMO_POR_PAGINA),
                Sort.by("nombre", "id"));
        return Pagina.de(clientes.buscar(q, pagina), ClienteRespuesta::de);
    }

    @PostMapping
    ResponseEntity<ClienteRespuesta> crear(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ClientePeticion p) {
        Cliente cliente = clientes.registrarSinCuenta(UsuarioActual.de(jwt).id(), p.nombre(), p.telefono(), p.direccion(), p.aceptaWhatsapp(),
                p.propietarioComplicado());
        return ResponseEntity.created(URI.create("/api/v1/clientes/" + cliente.getId()))
                .body(ClienteRespuesta.de(cliente));
    }

    @GetMapping("/{id}")
    ClienteRespuesta ver(@PathVariable Long id) {
        return ClienteRespuesta.de(clientes.porId(id));
    }

    @PutMapping("/{id}")
    ClienteRespuesta actualizar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody ClientePeticion p) {
        return ClienteRespuesta.de(clientes.actualizar(UsuarioActual.de(jwt).id(), id, p.nombre(), p.telefono(),
                p.direccion(), p.aceptaWhatsapp(), p.propietarioComplicado()));
    }

    /** HU-18: solo la alerta «propietario complicado»; queda registrada con fecha y autor. */
    @PatchMapping("/{id}/alertas")
    ClienteRespuesta marcarAlertas(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody AlertasClientePeticion p) {
        return ClienteRespuesta.de(clientes.marcarComplicado(UsuarioActual.de(jwt).id(), id, p.propietarioComplicado()));
    }
}
