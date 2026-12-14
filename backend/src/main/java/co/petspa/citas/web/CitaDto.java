package co.petspa.citas.web;

import co.petspa.citas.dominio.CanalCita;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.CitaServicio;
import co.petspa.citas.dominio.EstadoCita;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Cuerpos de petición y respuesta del módulo citas. La respuesta no lleva alertas internas de la mascota ni del
 * propietario, así que sirve igual para el cliente (Ley 1581, REQ-24).
 */
public final class CitaDto {

    private static final String MSG_INDICACIONES = "Máximo 1000 caracteres";

    private CitaDto() {
    }

    public record CitaPeticion(
            @NotNull(message = "Elige la mascota") Long mascotaId,
            @NotEmpty(message = "Elige al menos un servicio")
            @Size(max = 10, message = "Máximo 10 servicios") List<@NotNull(message = "Servicio vacío") Long> servicioIds,
            @NotNull(message = "Elige la sede") Long sedeId,
            @NotNull(message = "Elige la hora") OffsetDateTime inicio,
            @Size(max = 1000, message = MSG_INDICACIONES) String indicaciones,
            /** Solo para el personal (HU-6): WHATSAPP o LOCAL. Para el cliente siempre es EN_LINEA. */
            CanalCita canal) {
    }

    public record IndicacionesPeticion(@Size(max = 1000, message = MSG_INDICACIONES) String indicaciones) {
    }

    /** Sin {@code fecha}: los días con cupo. Con {@code fecha}: las horas de inicio libres ese día. */
    public record DisponibilidadRespuesta(int duracionMin, BigDecimal valorTotal, List<LocalDate> dias,
            List<OffsetDateTime> franjas) {
    }

    public record ServicioCita(Long id, String nombre, int duracionMin, BigDecimal valor) {

        static ServicioCita de(CitaServicio s) {
            return new ServicioCita(s.getServicio().getId(), s.getServicio().getNombre(), s.getDuracionMin(),
                    s.getValor().setScale(2));
        }
    }

    public record MascotaCita(Long id, String nombre) {
    }

    public record SedeCita(Long id, String nombre, String direccion) {
    }

    public record CitaRespuesta(Long id, String codigo, EstadoCita estado, CanalCita canal, MascotaCita mascota,
            SedeCita sede, OffsetDateTime inicio, OffsetDateTime fin, OffsetDateTime horaEstimadaRecogida,
            BigDecimal valorTotal, String indicaciones, List<ServicioCita> servicios) {

        static CitaRespuesta de(Cita c) {
            return new CitaRespuesta(c.getId(), c.getCodigo(), c.getEstado(), c.getCanal(),
                    new MascotaCita(c.getMascota().getId(), c.getMascota().getNombre()),
                    new SedeCita(c.getSede().getId(), c.getSede().getNombre(), c.getSede().getDireccion()),
                    c.getInicio(), c.getFin(), c.getHoraEstimadaRecogida(), c.getValorTotal().setScale(2),
                    c.getIndicaciones(), c.getServicios().stream().map(ServicioCita::de).toList());
        }
    }
}
