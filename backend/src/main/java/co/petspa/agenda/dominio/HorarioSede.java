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

/** Horas en que una sede atiende un día de la semana. */
@Entity
public class HorarioSede extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sede_id")
    private Sede sede;
    /** 1 = lunes … 7 = domingo, igual que {@link DayOfWeek#getValue()}. */
    private short diaSemana;
    private LocalTime horaApertura;
    private LocalTime horaCierre;

    protected HorarioSede() {
    }

    HorarioSede(Sede sede, DayOfWeek dia, LocalTime apertura, LocalTime cierre) {
        this.sede = sede;
        this.diaSemana = (short) dia.getValue();
        actualizar(apertura, cierre);
    }

    void actualizar(LocalTime apertura, LocalTime cierre) {
        this.horaApertura = apertura;
        this.horaCierre = cierre;
    }

    public DayOfWeek getDia() {
        return DayOfWeek.of(diaSemana);
    }

    public LocalTime getHoraApertura() {
        return horaApertura;
    }

    public LocalTime getHoraCierre() {
        return horaCierre;
    }
}
