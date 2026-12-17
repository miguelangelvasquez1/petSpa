package co.petspa.agenda.web;

import co.petspa.agenda.dominio.AsignacionTrabajador;
import co.petspa.agenda.dominio.Ausencia;
import co.petspa.agenda.dominio.Groomer;
import co.petspa.agenda.dominio.HorarioSede;
import co.petspa.agenda.dominio.Sede;
import co.petspa.agenda.servicio.TrabajadorServicio;
import co.petspa.compartido.seguridad.Rol;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Cuerpos de petición y respuesta del módulo agenda. Días de la semana: 1 = lunes … 7 = domingo. */
public final class AgendaDto {

    private static final String MSG_DIA = "El día debe estar entre 1 (lunes) y 7 (domingo)";

    private AgendaDto() {
    }

    public record SedePeticion(
            @NotBlank(message = "Escribe el nombre") @Size(max = 80, message = "Máximo 80 caracteres") String nombre,
            @NotBlank(message = "Escribe la dirección") @Size(max = 200, message = "Máximo 200 caracteres") String direccion) {
    }

    public record EstadoPeticion(@NotNull(message = "Indica si queda activo") Boolean activo) {
    }

    public record HorarioPeticion(
            @NotNull(message = MSG_DIA) @Min(value = 1, message = MSG_DIA) @Max(value = 7, message = MSG_DIA) Integer diaSemana,
            @NotNull(message = "Escribe la hora de apertura") LocalTime horaApertura,
            @NotNull(message = "Escribe la hora de cierre") LocalTime horaCierre) {

        @AssertTrue(message = "La hora de cierre debe ser posterior a la de apertura")
        boolean isHorasEnOrden() {
            return horaApertura == null || horaCierre == null || horaApertura.isBefore(horaCierre);
        }
    }

    /** Los días que no vengan quedan sin atención. */
    public record HorariosPeticion(
            @NotNull(message = "Faltan los horarios") List<@NotNull(message = "Horario vacío") @Valid HorarioPeticion> horarios) {

        @AssertTrue(message = "Hay un día repetido")
        boolean isDiasSinRepetir() {
            return horarios == null || horarios.stream().filter(h -> h != null && h.diaSemana() != null)
                    .map(HorarioPeticion::diaSemana).distinct().count()
                    == horarios.stream().filter(h -> h != null && h.diaSemana() != null).count();
        }

        Map<DayOfWeek, Sede.Franja> semana() {
            return horarios.stream().collect(Collectors.toMap(h -> DayOfWeek.of(h.diaSemana()),
                    h -> new Sede.Franja(h.horaApertura(), h.horaCierre())));
        }
    }

    public record HorarioRespuesta(int diaSemana, LocalTime horaApertura, LocalTime horaCierre) {

        static HorarioRespuesta de(HorarioSede h) {
            return new HorarioRespuesta(h.getDia().getValue(), h.getHoraApertura(), h.getHoraCierre());
        }
    }

    public record SedeRespuesta(Long id, String nombre, String direccion, boolean activa, List<HorarioRespuesta> horarios) {

        static SedeRespuesta de(Sede s) {
            return new SedeRespuesta(s.getId(), s.getNombre(), s.getDireccion(), s.isActiva(),
                    s.getHorarios().stream().map(HorarioRespuesta::de).toList());
        }
    }

    /** Si el correo ya es de un administrador, se le crea el perfil de trabajador y la contraseña se ignora. */
    public record GroomerPeticion(
            @NotBlank(message = "Escribe el nombre") @Size(max = 120, message = "Máximo 120 caracteres") String nombre,
            @NotBlank(message = "Escribe un correo válido") @Email(message = "Escribe un correo válido")
            @Size(max = 160, message = "Máximo 160 caracteres") String email,
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres") String passwordInicial) {
    }

    public record GroomerRespuesta(Long id, String nombre, String email, boolean esAdmin, boolean activo) {

        static GroomerRespuesta de(Groomer g) {
            return new GroomerRespuesta(g.getId(), g.getNombre(), g.getUsuario().getEmail(),
                    g.getUsuario().getRol() == Rol.ADMIN, g.isActivo());
        }
    }

    /** Vista para el personal que no administra: sin correo. */
    public record GroomerResumen(Long id, String nombre, boolean activo) {

        static GroomerResumen de(Groomer g) {
            return new GroomerResumen(g.getId(), g.getNombre(), g.isActivo());
        }
    }

    /** Sin horas, el tramo es todo el horario de la sede ese día. */
    public record DiaAsignado(
            @NotNull(message = MSG_DIA) @Min(value = 1, message = MSG_DIA) @Max(value = 7, message = MSG_DIA) Integer diaSemana,
            @NotNull(message = "Elige la sede") Long sedeId, LocalTime horaInicio, LocalTime horaFin) {

        @AssertTrue(message = "Escribe las dos horas, con el fin después del inicio")
        boolean isHorasEnOrden() {
            return horaInicio == null ? horaFin == null : horaFin != null && horaInicio.isBefore(horaFin);
        }
    }

    /** Un elemento por tramo; un día puede tener varios. Los días que no vengan son de descanso. */
    public record SemanaPeticion(
            @NotNull(message = "Faltan los días") List<@NotNull(message = "Día vacío") @Valid DiaAsignado> dias) {

        List<TrabajadorServicio.Tramo> tramos() {
            return dias.stream().map(d -> new TrabajadorServicio.Tramo(DayOfWeek.of(d.diaSemana()), d.sedeId(),
                    d.horaInicio(), d.horaFin())).toList();
        }
    }

    /** Los mismos tramos para cada uno de {@code diasSemana}; reemplaza lo que haya esos días. Sin tramos, descansan. */
    public record DiasPeticion(
            @NotEmpty(message = "Elige el día") List<@NotNull(message = MSG_DIA) @Min(value = 1, message = MSG_DIA)
            @Max(value = 7, message = MSG_DIA) Integer> diasSemana,
            @NotNull(message = "Faltan los tramos") List<@NotNull(message = "Tramo vacío") @Valid BloquePeticion> tramos) {

        Set<DayOfWeek> dias() {
            return diasSemana.stream().map(DayOfWeek::of).collect(Collectors.toSet());
        }

        List<TrabajadorServicio.Bloque> bloques() {
            return tramos.stream().map(t -> new TrabajadorServicio.Bloque(t.sedeId(), t.horaInicio(), t.horaFin(),
                    Set.copyOf(t.groomerIds()))).toList();
        }
    }

    /** Un tramo en una sede con quienes lo trabajan. Sin horas, es todo el horario de la sede. */
    public record BloquePeticion(
            @NotNull(message = "Elige la sede") Long sedeId, LocalTime horaInicio, LocalTime horaFin,
            @NotEmpty(message = "Elige quién trabaja en el tramo") List<@NotNull(message = "Trabajador vacío") Long> groomerIds) {

        @AssertTrue(message = "Escribe las dos horas, con el fin después del inicio")
        boolean isHorasEnOrden() {
            return horaInicio == null ? horaFin == null : horaFin != null && horaInicio.isBefore(horaFin);
        }
    }

    public record AsignacionRespuesta(Long groomerId, int diaSemana, Long sedeId, LocalTime horaInicio, LocalTime horaFin) {

        static AsignacionRespuesta de(AsignacionTrabajador a) {
            return new AsignacionRespuesta(a.getGroomer().getId(), a.getDia().getValue(), a.getSede().getId(),
                    a.getHoraInicio(), a.getHoraFin());
        }
    }

    /** Sin {@code hasta} es un solo día; sin horas, días completos. Las horas aplican a cada día del rango. */
    public record AusenciaPeticion(
            @NotNull(message = "Elige el trabajador") Long groomerId,
            @NotNull(message = "Elige la fecha") LocalDate desde, LocalDate hasta,
            LocalTime horaInicio, LocalTime horaFin) {

        @AssertTrue(message = "La fecha final no puede ser anterior a la inicial")
        boolean isFechasEnOrden() {
            return desde == null || hasta == null || !hasta.isBefore(desde);
        }

        @AssertTrue(message = "Escribe las dos horas, con el fin después del inicio")
        boolean isHorasEnOrden() {
            return horaInicio == null ? horaFin == null : horaFin != null && horaInicio.isBefore(horaFin);
        }

        LocalDate ultimoDia() {
            return hasta != null ? hasta : desde;
        }
    }

    public record AusenciaRespuesta(Long id, Long groomerId, String groomerNombre, LocalDate desde, LocalDate hasta,
            LocalTime horaInicio, LocalTime horaFin, boolean retraso) {

        static AusenciaRespuesta de(Ausencia a) {
            return new AusenciaRespuesta(a.getId(), a.getGroomer().getId(), a.getGroomer().getNombre(),
                    a.getFechaDesde(), a.getFechaHasta(), a.getHoraInicio(), a.getHoraFin(),
                    a.isEsRetraso());
        }
    }
}
