package co.petspa.citas.web;

import co.petspa.citas.servicio.AgendaServicio;
import co.petspa.citas.web.CitaDto.AgendaRespuesta;
import co.petspa.citas.web.CitaDto.CitaPersonal;
import co.petspa.citas.web.CitaDto.PendienteRecoger;
import co.petspa.citas.web.CitaDto.TransicionPeticion;
import co.petspa.compartido.seguridad.UsuarioActual;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Agenda del día, búsqueda, ficha de recepción y cambios de estado (HU-8, HU-17). Solo personal. */
@RestController
class AgendaControlador {

    private final AgendaServicio agenda;
    private final ZoneId zona;

    AgendaControlador(AgendaServicio agenda, @Value("${petspa.zona-horaria}") ZoneId zona) {
        this.agenda = agenda;
        this.zona = zona;
    }

    /**
     * Sin {@code fecha}: hoy. Sin {@code hasta}: solo ese día. Sin {@code sedeId} y para un día: la sede donde trabaja
     * quien consulta (o todas); para varios días: todas.
     */
    @GetMapping("/api/v1/agenda")
    AgendaRespuesta delDia(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) LocalDate fecha,
            @RequestParam(required = false) LocalDate hasta, @RequestParam(required = false) Long sedeId) {
        LocalDate desde = fecha == null ? hoy() : fecha;
        AgendaServicio.Agenda a = agenda.agenda(UsuarioActual.de(jwt), desde, hasta == null ? desde : hasta, sedeId);
        return new AgendaRespuesta(a.fecha(), a.sedeId(), a.citas().stream().map(f -> CitaPersonal.de(f, zona))
                .toList());
    }

    @GetMapping("/api/v1/citas/buscar")
    List<CitaPersonal> buscar(@RequestParam String q, @RequestParam(required = false) LocalDate fecha,
            @RequestParam(required = false) LocalDate hasta) {
        LocalDate desde = fecha == null ? hoy() : fecha;
        return agenda.buscar(q, desde, hasta == null ? desde : hasta).stream()
                .map(f -> CitaPersonal.de(f, zona)).toList();
    }

    /** Citas que se quedaron sin trabajadores suficientes, por ejemplo tras registrar una ausencia. */
    @GetMapping("/api/v1/citas/sin-cupo")
    List<CitaPersonal> sinCupo(@RequestParam LocalDate desde, @RequestParam LocalDate hasta) {
        return agenda.sinCupo(desde, hasta).stream().map(f -> CitaPersonal.de(f, zona)).toList();
    }

    /** HU-13: sin {@code sedeId}, todas las sedes. */
    @GetMapping("/api/v1/citas/pendientes-recoger")
    List<PendienteRecoger> pendientesDeRecoger(@RequestParam(required = false) Long sedeId) {
        return agenda.pendientesDeRecoger(sedeId).stream().map(PendienteRecoger::de).toList();
    }

    @GetMapping("/api/v1/citas/{id}/ficha")
    CitaPersonal ficha(@PathVariable Long id) {
        return CitaPersonal.de(agenda.ficha(id), zona);
    }

    @PostMapping("/api/v1/citas/{id}/transiciones")
    CitaPersonal transicionar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
            @Valid @RequestBody TransicionPeticion p) {
        return CitaPersonal.de(agenda.transicionar(UsuarioActual.de(jwt), id, p.estado(), p.groomerId()), zona);
    }

    private LocalDate hoy() {
        return LocalDate.now(zona);
    }
}
