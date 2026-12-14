package co.petspa.citas.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.servicios.dominio.Servicio;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;

/** Servicio incluido en una cita, con duración y valor congelados al reservar. */
@Entity
public class CitaServicio extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cita_id")
    private Cita cita;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "servicio_id")
    private Servicio servicio;
    private int duracionMin;
    private BigDecimal valor;

    protected CitaServicio() {
    }

    CitaServicio(Cita cita, Servicio servicio, int duracionMin, BigDecimal valor) {
        this.cita = cita;
        this.servicio = servicio;
        this.duracionMin = duracionMin;
        this.valor = valor;
    }

    public Servicio getServicio() {
        return servicio;
    }

    public int getDuracionMin() {
        return duracionMin;
    }

    public BigDecimal getValor() {
        return valor;
    }
}
