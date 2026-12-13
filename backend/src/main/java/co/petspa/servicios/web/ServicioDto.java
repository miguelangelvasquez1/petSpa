package co.petspa.servicios.web;

import co.petspa.compartido.dominio.Tamano;
import co.petspa.servicios.dominio.Servicio;
import co.petspa.servicios.dominio.TarifaServicio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

public final class ServicioDto {

    private ServicioDto() {
    }

    public record TarifaPeticion(
            @NotNull(message = "Indica el tamaño") Tamano tamano,
            @NotNull(message = "Escribe la duración") @Min(value = 1, message = "La duración debe ser mayor que 0")
            @Max(value = 1440, message = "La duración no puede pasar de un día") Integer duracionMin,
            @NotNull(message = "Escribe el precio") @DecimalMin(value = "0", message = "El precio no puede ser negativo")
            @Digits(integer = 8, fraction = 2, message = "El precio no es válido") BigDecimal valor) {
    }

    /** Los tamaños que no vengan en {@code tarifas} quedan pendientes: no hay valores por defecto (ERS 4.1). */
    public record ServicioPeticion(
            @NotBlank(message = "Escribe el nombre") @Size(max = 80, message = "Máximo 80 caracteres") String nombre,
            @Size(max = 300, message = "Máximo 300 caracteres") String descripcion,
            @NotNull(message = "Faltan las tarifas") List<@NotNull(message = "Tarifa vacía") @Valid TarifaPeticion> tarifas) {

        @AssertTrue(message = "Hay un tamaño repetido")
        boolean isTarifasSinRepetir() {
            return tarifas == null || tarifas.stream().filter(t -> t != null && t.tamano() != null)
                    .collect(Collectors.groupingBy(TarifaPeticion::tamano, Collectors.counting()))
                    .values().stream().allMatch(n -> n == 1);
        }

        Map<Tamano, Servicio.Precio> precios() {
            return tarifas.stream().collect(Collectors.toMap(TarifaPeticion::tamano,
                    t -> new Servicio.Precio(t.duracionMin(), t.valor())));
        }
    }

    public record EstadoPeticion(@NotNull(message = "Indica si queda activo") Boolean activo) {
    }

    /** Duración y valor nulos significan "pendiente de definir". */
    public record TarifaRespuesta(Tamano tamano, Integer duracionMin, BigDecimal valor) {
    }

    /** Siempre trae los tres tamaños, para que la interfaz muestre cuáles faltan. */
    public record ServicioRespuesta(Long id, String nombre, String descripcion, boolean activo,
            List<TarifaRespuesta> tarifas) {

        static ServicioRespuesta de(Servicio s) {
            List<TarifaRespuesta> tarifas = Arrays.stream(Tamano.values()).map(tamano -> {
                Optional<TarifaServicio> tarifa = s.tarifa(tamano);
                return new TarifaRespuesta(tamano, tarifa.map(TarifaServicio::getDuracionMin).orElse(null),
                        tarifa.map(t -> t.getValor().setScale(2)).orElse(null));
            }).toList();
            return new ServicioRespuesta(s.getId(), s.getNombre(), s.getDescripcion(), s.isActivo(), tarifas);
        }
    }
}
