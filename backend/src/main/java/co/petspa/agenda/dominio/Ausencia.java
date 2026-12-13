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

/** Día completo en que un trabajador no viene. Baja en 1 la capacidad de su sede esa fecha. Sin motivo (Ley 1581). */
@Entity
public class Ausencia extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "groomer_id")
    private Groomer groomer;
    private LocalDate fecha;

    protected Ausencia() {
    }

    public Ausencia(Groomer groomer, LocalDate fecha) {
        this.groomer = groomer;
        this.fecha = fecha;
    }

    public Long getId() {
        return id;
    }

    public Groomer getGroomer() {
        return groomer;
    }

    public LocalDate getFecha() {
        return fecha;
    }
}
