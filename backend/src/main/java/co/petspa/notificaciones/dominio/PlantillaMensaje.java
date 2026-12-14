package co.petspa.notificaciones.dominio;

import co.petspa.compartido.dominio.EntidadAuditable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** Plantilla de WhatsApp registrada en Meta. El texto usa {{n}} con las variables que permite su tipo. */
@Entity
public class PlantillaMensaje extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    private TipoPlantilla tipo;
    private String nombreMeta;
    private String idioma;
    private String texto;
    @Enumerated(EnumType.STRING)
    private EstadoPlantilla estadoMeta;

    protected PlantillaMensaje() {
    }

    /**
     * Si cambia el texto, el nombre o el idioma, ya no es lo que Meta revisó: vuelve a BORRADOR. Si no cambian,
     * se guarda el estado indicado (el administrador lo copia del panel de Meta).
     */
    public void actualizar(String nombreMeta, String idioma, String texto, EstadoPlantilla estado) {
        boolean cambioContenido = !this.texto.equals(texto) || !this.nombreMeta.equals(nombreMeta)
                || !this.idioma.equals(idioma);
        this.nombreMeta = nombreMeta;
        this.idioma = idioma;
        this.texto = texto;
        this.estadoMeta = cambioContenido ? EstadoPlantilla.BORRADOR : estado;
    }

    public Long getId() {
        return id;
    }

    public TipoPlantilla getTipo() {
        return tipo;
    }

    public String getNombreMeta() {
        return nombreMeta;
    }

    public String getIdioma() {
        return idioma;
    }

    public String getTexto() {
        return texto;
    }

    public EstadoPlantilla getEstadoMeta() {
        return estadoMeta;
    }
}
