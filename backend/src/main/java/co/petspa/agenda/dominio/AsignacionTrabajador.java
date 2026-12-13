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

/** En qué sede trabaja un trabajador un día de la semana. Sin asignación, ese día descansa. */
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

    protected AsignacionTrabajador() {
    }

    public AsignacionTrabajador(Groomer groomer, DayOfWeek dia, Sede sede) {
        this.groomer = groomer;
        this.diaSemana = (short) dia.getValue();
        this.sede = sede;
    }

    public void cambiarSede(Sede sede) {
        this.sede = sede;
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
}
