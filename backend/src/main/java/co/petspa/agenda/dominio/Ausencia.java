package co.petspa.agenda.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Fechas en que un trabajador no viene. Sin horas son días completos; con horas, ese tramo de cada día del rango.
 * Deja de contar en la capacidad de la sede donde esté a esas horas. Sin motivo (Ley 1581).
 */
@Entity
public class Ausencia extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "groomer_id")
    private Groomer groomer;
    private LocalDate fechaDesde;
    private LocalDate fechaHasta;
    private LocalTime horaInicio;
    private LocalTime horaFin;
    /** Llega tarde a su turno: {@code horaFin} es la hora estimada de llegada. */
    private boolean esRetraso;

    protected Ausencia() {
    }

    public Ausencia(Groomer groomer, LocalDate desde, LocalDate hasta, LocalTime horaInicio, LocalTime horaFin) {
        this.groomer = groomer;
        this.fechaDesde = desde;
        this.fechaHasta = hasta;
        this.horaInicio = horaInicio;
        this.horaFin = horaFin;
    }

    /** El trabajador llega a las {@code llegada} a un turno que empezaba a las {@code inicioTurno}. */
    public static Ausencia retraso(Groomer groomer, LocalDate fecha, LocalTime inicioTurno, LocalTime llegada) {
        Ausencia a = new Ausencia(groomer, fecha, fecha, inicioTurno, llegada);
        a.esRetraso = true;
        return a;
    }

    /** Si las horas dadas (nulas = todo el día) se cruzan con las de esta ausencia. */
    public boolean cruzaHoras(LocalTime desde, LocalTime hasta) {
        return horaInicio == null || desde == null || (desde.isBefore(horaFin) && hasta.isAfter(horaInicio));
    }

    /** Lo que queda de un turno de ese trabajador en un día cubierto por la ausencia. */
    public List<Turno> recortar(Turno turno) {
        return horaInicio == null ? List.of() : turno.menos(horaInicio, horaFin);
    }

    public Long getId() {
        return id;
    }

    public Groomer getGroomer() {
        return groomer;
    }

    public LocalDate getFechaDesde() {
        return fechaDesde;
    }

    public LocalDate getFechaHasta() {
        return fechaHasta;
    }

    public LocalTime getHoraInicio() {
        return horaInicio;
    }

    public LocalTime getHoraFin() {
        return horaFin;
    }

    public boolean isEsRetraso() {
        return esRetraso;
    }
}
