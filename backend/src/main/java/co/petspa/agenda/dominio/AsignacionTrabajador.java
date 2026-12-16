package co.petspa.agenda.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.time.DayOfWeek;
import java.time.LocalTime;

/**
 * Un tramo de la semana: en qué sede trabaja un trabajador un día y a qué horas. Sin horas es todo el horario de la
 * sede. Un día puede tener varios tramos; sin ninguno, descansa.
 */
@Entity
public class AsignacionTrabajador extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "groomer_id")
    private Groomer groomer;
    private short diaSemana;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sede_id")
    private Sede sede;
    private LocalTime horaInicio;
    private LocalTime horaFin;

    protected AsignacionTrabajador() {
    }

    public AsignacionTrabajador(Groomer groomer, DayOfWeek dia, Sede sede, LocalTime horaInicio, LocalTime horaFin) {
        this.groomer = groomer;
        this.diaSemana = (short) dia.getValue();
        this.sede = sede;
        this.horaInicio = horaInicio;
        this.horaFin = horaFin;
    }

    public Groomer getGroomer() {
        return groomer;
    }

    public DayOfWeek getDia() {
        return DayOfWeek.of(diaSemana);
    }

    public Sede getSede() {
        return sede;
    }

    public LocalTime getHoraInicio() {
        return horaInicio;
    }

    public LocalTime getHoraFin() {
        return horaFin;
    }
}
