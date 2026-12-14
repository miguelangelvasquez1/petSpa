package co.petspa.notificaciones.web;

import co.petspa.notificaciones.dominio.TipoPlantilla;
import co.petspa.notificaciones.servicio.AvisosAgendados;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** HU-14: avisar a los clientes agendados después de una cita. Solo personal (datos de contacto, Ley 1581). */
@RestController
class AvisosAgendadosControlador {

    private final AvisosAgendados avisos;

    AvisosAgendadosControlador(AvisosAgendados avisos) {
        this.avisos = avisos;
    }

    record CandidatoRespuesta(Long citaId, String codigo, OffsetDateTime inicio, String mascota, String cliente,
            String telefono, boolean yaAvisado, boolean tieneCanal) {

        static CandidatoRespuesta de(AvisosAgendados.Candidato c) {
            return new CandidatoRespuesta(c.cita().getId(), c.cita().getCodigo(), c.cita().getInicio(),
                    c.cita().getMascota().getNombre(), c.cliente().getNombre(), c.cliente().getTelefono(), c.yaAvisado(),
                    c.tieneCanal());
        }
    }

    /** {@code retrasoMin} solo para RETRASO. */
    record AvisarPeticion(
            @NotNull(message = "Indica el tipo de aviso") TipoPlantilla tipo,
            @NotEmpty(message = "Elige al menos un cliente")
            @Size(max = 50, message = "Máximo 50 clientes") List<@NotNull(message = "Cita vacía") Long> citaIds,
            Integer retrasoMin) {
    }

    /** {@code sinCanal}: citas cuyo cliente no acepta WhatsApp ni tiene correo; hay que llamarlo. */
    record AvisarRespuesta(int programados, List<Long> sinCanal) {
    }

    @GetMapping("/api/v1/citas/{id}/clientes-a-avisar")
    List<CandidatoRespuesta> candidatos(@PathVariable Long id, @RequestParam TipoPlantilla tipo) {
        return avisos.candidatos(id, tipo).stream().map(CandidatoRespuesta::de).toList();
    }

    @PostMapping("/api/v1/citas/{id}/avisar-agendados")
    AvisarRespuesta avisar(@PathVariable Long id, @Valid @RequestBody AvisarPeticion p) {
        AvisosAgendados.Resultado r = avisos.avisar(id, p.tipo(), p.citaIds(), p.retrasoMin());
        return new AvisarRespuesta(r.programados(), r.sinCanal());
    }
}
