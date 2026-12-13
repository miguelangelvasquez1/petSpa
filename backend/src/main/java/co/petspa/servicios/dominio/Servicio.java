package co.petspa.servicios.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import co.petspa.compartido.dominio.Tamano;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Servicio del catálogo. Desactivarlo lo oculta a los clientes sin perder el historial (HU-3). */
@Entity
public class Servicio extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    private String descripcion;
    private boolean activo = true;
    @OneToMany(mappedBy = "servicio", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TarifaServicio> tarifas = new ArrayList<>();

    public record Precio(int duracionMin, BigDecimal valor) {
    }

    protected Servicio() {
    }

    public Servicio(String nombre, String descripcion, Map<Tamano, Precio> precios) {
        actualizar(nombre, descripcion, precios);
    }

    /** Un tamaño que no venga en {@code precios} queda pendiente de definir. */
    public void actualizar(String nombre, String descripcion, Map<Tamano, Precio> precios) {
        this.nombre = nombre.strip();
        this.descripcion = descripcion == null || descripcion.isBlank() ? null : descripcion.strip();
        tarifas.removeIf(t -> !precios.containsKey(t.getTamano()));
        // Se modifica la fila existente en vez de borrarla y crearla: Hibernate inserta antes de borrar y
        // chocaría con UNIQUE (servicio_id, tamano).
        precios.forEach((tamano, precio) -> tarifa(tamano).ifPresentOrElse(
                t -> t.actualizar(precio.duracionMin(), precio.valor()),
                () -> tarifas.add(new TarifaServicio(this, tamano, precio.duracionMin(), precio.valor()))));
    }

    public Optional<TarifaServicio> tarifa(Tamano tamano) {
        return tarifas.stream().filter(t -> t.getTamano() == tamano).findFirst();
    }

    public void cambiarEstado(boolean activo) {
        this.activo = activo;
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }

    public String getDescripcion() {
        return descripcion;
    }

    public boolean isActivo() {
        return activo;
    }
}
