package co.petspa.agenda.web;

import co.petspa.agenda.dominio.Ausencia;
import co.petspa.agenda.servicio.AusenciaServicio;
import co.petspa.agenda.web.AgendaDto.AusenciaPeticion;
import co.petspa.agenda.web.AgendaDto.AusenciaRespuesta;
import jakarta.validation.Valid;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ausencias")
class AusenciaControlador {

    private final AusenciaServicio ausencias;

    AusenciaControlador(AusenciaServicio ausencias) {
        this.ausencias = ausencias;
    }

    @GetMapping
    List<AusenciaRespuesta> listar(@RequestParam(required = false) LocalDate desde,
            @RequestParam(required = false) LocalDate hasta) {
        return ausencias.listar(desde, hasta).stream().map(AusenciaRespuesta::de).toList();
    }

    @PostMapping
    ResponseEntity<AusenciaRespuesta> registrar(@Valid @RequestBody AusenciaPeticion p) {
        Ausencia ausencia = ausencias.registrar(p.groomerId(), p.desde(), p.ultimoDia(), p.horaInicio(),
                p.horaFin());
        return ResponseEntity.created(URI.create("/api/v1/ausencias/" + ausencia.getId()))
                .body(AusenciaRespuesta.de(ausencia));
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> eliminar(@PathVariable Long id) {
        ausencias.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
