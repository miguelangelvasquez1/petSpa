package co.petspa.configuracion.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

/** Valor del negocio configurable por el administrador. {@code valor == null} significa pendiente de definir. */
@Entity
public class Parametro extends EntidadAuditable {

    @Id
    private String clave;
    private String valor;
    @Enumerated(EnumType.STRING)
    private TipoParametro tipo;
    private boolean editable;
    private String descripcion;

    protected Parametro() {
    }

    public void cambiarValor(String valor) {
        this.valor = valor;
    }

    public String getClave() {
        return clave;
    }

    public String getValor() {
        return valor;
    }

    public TipoParametro getTipo() {
        return tipo;
    }

    public boolean isEditable() {
        return editable;
    }

    public String getDescripcion() {
        return descripcion;
    }
}
