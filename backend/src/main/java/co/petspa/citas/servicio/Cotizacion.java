package co.petspa.citas.servicio;

import co.petspa.citas.dominio.Cita;
import java.math.BigDecimal;
import java.util.List;

/** Servicios elegidos con la duración y el valor que corresponden al tamaño de la mascota. */
public record Cotizacion(List<Cita.Linea> lineas) {

    public int duracionMin() {
        return lineas.stream().mapToInt(Cita.Linea::duracionMin).sum();
    }

    public BigDecimal valorTotal() {
        return lineas.stream().map(Cita.Linea::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
