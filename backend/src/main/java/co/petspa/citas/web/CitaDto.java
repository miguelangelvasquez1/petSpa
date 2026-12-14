package co.petspa.citas.web;

import co.petspa.citas.dominio.CanalCita;
import co.petspa.citas.dominio.Cita;
import co.petspa.citas.dominio.CitaServicio;
import co.petspa.citas.dominio.EstadoCita;
import co.petspa.citas.servicio.AgendaServicio;
import co.petspa.clientes.dominio.Cliente;
import co.petspa.clientes.dominio.Mascota;
import co.petspa.compartido.dominio.Tamano;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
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

    /** HU-7: sin {@code sedeId} se queda en la misma sede. */
    public record ReprogramarPeticion(Long sedeId, @NotNull(message = "Elige la nueva hora") OffsetDateTime inicio) {
    }

    public record CancelarPeticion(@Size(max = 300, message = "Máximo 300 caracteres") String motivo) {
    }

    /** {@code groomerId} solo al pasar a EN_ATENCION; si falta, la atiende quien hace el cambio. */
    public record TransicionPeticion(@NotNull(message = "Indica el nuevo estado") EstadoCita estado, Long groomerId) {
    }

    // ---- Solo para el personal: incluye datos de contacto y alertas internas (Ley 1581, nunca al CLIENTE) ----

    public record ClienteFicha(Long id, String nombre, String telefono, boolean propietarioComplicado) {
    }

    public record MascotaFicha(Long id, String nombre, String raza, Tamano tamano, LocalDate fechaNacimiento,
            String notas, boolean tieneFoto, LocalDate vacunacionVence, boolean vacunacionVencida,
            LocalDate desparasitacionVence, boolean desparasitacionVencida, boolean agresiva, boolean noAdmitir) {

        /** HU-19: vencida si vence antes del {@code dia} de la cita. */
        static MascotaFicha de(Mascota m, LocalDate dia) {
            return new MascotaFicha(m.getId(), m.getNombre(), m.getRaza(), m.getTamano(), m.getFechaNacimiento(),
                    m.getNotas(), m.getFotoRuta() != null, m.getVacunacionVence(), vencida(m.getVacunacionVence(), dia),
                    m.getDesparasitacionVence(), vencida(m.getDesparasitacionVence(), dia), m.isAgresiva(),
                    m.isNoAdmitir());
        }

        private static boolean vencida(LocalDate vence, LocalDate dia) {
            return vence != null && vence.isBefore(dia);
        }
    }

    public record GroomerCita(Long id, String nombre) {
    }

    public record AvisoFallido(Long id, String tipo, String error) {
    }

    /** Ficha de recepción y fila de la agenda del día (HU-8, HU-17). */
    public record CitaPersonal(Long id, String codigo, EstadoCita estado, CanalCita canal, ClienteFicha cliente,
            MascotaFicha mascota, SedeCita sede, GroomerCita groomer, OffsetDateTime inicio, OffsetDateTime fin,
            OffsetDateTime horaEstimadaRecogida, OffsetDateTime horaLlegada, OffsetDateTime horaLista,
            OffsetDateTime horaEntrega, BigDecimal valorTotal, String indicaciones, String motivoCancelacion,
            List<ServicioCita> servicios, Boolean llegadaTarde, List<AvisoFallido> avisosFallidos) {

        static CitaPersonal de(AgendaServicio.Fila f, ZoneId zona) {
            Cita c = f.cita();
            Cliente cl = f.cliente();
            return new CitaPersonal(c.getId(), c.getCodigo(), c.getEstado(), c.getCanal(),
                    new ClienteFicha(cl.getId(), cl.getNombre(), cl.getTelefono(), cl.isPropietarioComplicado()),
                    MascotaFicha.de(c.getMascota(), c.getInicio().atZoneSameInstant(zona).toLocalDate()),
                    new SedeCita(c.getSede().getId(), c.getSede().getNombre(), c.getSede().getDireccion()),
                    c.getGroomer() == null ? null : new GroomerCita(c.getGroomer().getId(), c.getGroomer().getNombre()),
                    c.getInicio(), c.getFin(), c.getHoraEstimadaRecogida(), c.getHoraLlegada(), c.getHoraLista(),
                    c.getHoraEntrega(), c.getValorTotal().setScale(2), c.getIndicaciones(), c.getMotivoCancelacion(),
                    c.getServicios().stream().map(ServicioCita::de).toList(), f.llegadaTarde(),
                    f.avisosFallidos().stream().map(a -> new AvisoFallido(a.id(), a.tipo(), a.error())).toList());
        }
    }

    /** HU-13: {@code plazoVencido} y {@code venceEn} son null si el plazo de recogida no está definido. */
    public record PendienteRecoger(Long id, String codigo, MascotaCita mascota, ClienteFicha cliente, SedeCita sede,
            OffsetDateTime horaLista, long minutosEsperando, OffsetDateTime venceEn, Boolean plazoVencido) {

        static PendienteRecoger de(AgendaServicio.Pendiente p) {
            Cita c = p.cita();
            Cliente cl = p.cliente();
            return new PendienteRecoger(c.getId(), c.getCodigo(),
                    new MascotaCita(c.getMascota().getId(), c.getMascota().getNombre()),
                    new ClienteFicha(cl.getId(), cl.getNombre(), cl.getTelefono(), cl.isPropietarioComplicado()),
                    new SedeCita(c.getSede().getId(), c.getSede().getNombre(), c.getSede().getDireccion()),
                    c.getHoraLista(), p.minutosEsperando(), p.venceEn(), p.plazoVencido());
        }
    }

    public record AgendaRespuesta(LocalDate fecha, Long sedeId, List<CitaPersonal> citas) {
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
