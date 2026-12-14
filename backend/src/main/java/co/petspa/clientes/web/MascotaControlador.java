package co.petspa.clientes.web;

import co.petspa.clientes.dominio.Mascota;
import co.petspa.clientes.dominio.TipoImagen;
import co.petspa.clientes.servicio.MascotaServicio;
import co.petspa.clientes.web.MascotaDto.AlertasPeticion;
import co.petspa.clientes.web.MascotaDto.MascotaPeticion;
import co.petspa.clientes.web.MascotaDto.MascotaRespuesta;
import co.petspa.compartido.archivos.Imagen;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/mascotas")
class MascotaControlador {

    private final MascotaServicio mascotas;

    MascotaControlador(MascotaServicio mascotas) {
        this.mascotas = mascotas;
    }

    @GetMapping
    List<MascotaRespuesta> listar(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) Long clienteId) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        return mascotas.listar(usuario, clienteId).stream().map(m -> MascotaRespuesta.de(m, usuario)).toList();
    }

    @PostMapping
    ResponseEntity<MascotaRespuesta> crear(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody MascotaPeticion peticion) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        Mascota mascota = mascotas.crear(usuario, peticion.clienteId(), peticion.datos());
        return ResponseEntity.created(URI.create("/api/v1/mascotas/" + mascota.getId()))
                .body(MascotaRespuesta.de(mascota, usuario));
    }

    @GetMapping("/{id}")
    MascotaRespuesta ver(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        return MascotaRespuesta.de(mascotas.buscar(usuario, id), usuario);
    }

    /** El dueño de una mascota no se cambia: {@code clienteId} se ignora al editar. */
    @PutMapping("/{id}")
    MascotaRespuesta actualizar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody MascotaPeticion peticion) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        return MascotaRespuesta.de(mascotas.actualizar(usuario, id, peticion.datos()), usuario);
    }

    /** HU-18: solo personal (ver SeguridadConfig). Lo que no venga no cambia. */
    @PatchMapping("/{id}/alertas")
    MascotaRespuesta marcarAlertas(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @RequestBody AlertasPeticion p) {
        UsuarioActual usuario = UsuarioActual.de(jwt);
        return MascotaRespuesta.de(mascotas.marcarAlertas(usuario, id, p.agresiva(), p.noAdmitir()), usuario);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void inactivar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        mascotas.inactivar(UsuarioActual.de(jwt), id);
    }

    @PutMapping(path = "/{id}/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void subirFoto(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @RequestParam MultipartFile archivo)
            throws IOException {
        mascotas.guardarImagen(UsuarioActual.de(jwt), id, TipoImagen.FOTO, Imagen.de(archivo.getBytes()));
    }

    @PutMapping(path = "/{id}/carnet", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void subirCarnet(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @RequestParam MultipartFile archivo)
            throws IOException {
        mascotas.guardarImagen(UsuarioActual.de(jwt), id, TipoImagen.CARNET, Imagen.de(archivo.getBytes()));
    }

    @GetMapping("/{id}/foto")
    ResponseEntity<byte[]> verFoto(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return imagen(mascotas.leerImagen(UsuarioActual.de(jwt), id, TipoImagen.FOTO));
    }

    @GetMapping("/{id}/carnet")
    ResponseEntity<byte[]> verCarnet(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return imagen(mascotas.leerImagen(UsuarioActual.de(jwt), id, TipoImagen.CARNET));
    }

    private static ResponseEntity<byte[]> imagen(Imagen imagen) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(imagen.tipo().mime()))
                .cacheControl(CacheControl.noStore())
                .body(imagen.contenido());
    }
}
