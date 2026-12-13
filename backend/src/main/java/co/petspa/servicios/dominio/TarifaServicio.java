package co.petspa.servicios.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.compartido.dominio.Tamano;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import java.math.BigDecimal;

/** Duración y precio (COP) de un servicio para un tamaño de mascota. */
@Entity
public class TarifaServicio extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "servicio_id")
    private Servicio servicio;
    @Enumerated(EnumType.STRING)
    private Tamano tamano;
    private int duracionMin;
    private BigDecimal valor;

    protected TarifaServicio() {
    }

    TarifaServicio(Servicio servicio, Tamano tamano, int duracionMin, BigDecimal valor) {
        this.servicio = servicio;
        this.tamano = tamano;
        actualizar(duracionMin, valor);
    }

    void actualizar(int duracionMin, BigDecimal valor) {
        this.duracionMin = duracionMin;
        this.valor = valor;
    }

    public Tamano getTamano() {
        return tamano;
    }

    public int getDuracionMin() {
        return duracionMin;
    }

    public BigDecimal getValor() {
        return valor;
    }
}
