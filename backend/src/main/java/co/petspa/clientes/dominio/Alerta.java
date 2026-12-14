package co.petspa.clientes.dominio;

/** Alertas internas del personal (HU-18). Nunca se muestran al rol CLIENTE (Ley 1581). */
public enum Alerta {
    AGRESIVA("Agresiva"),
    NO_ADMITIR("No admitir"),
    PROPIETARIO_COMPLICADO("Propietario complicado");

    private final String etiqueta;

    Alerta(String etiqueta) {
        this.etiqueta = etiqueta;
    }

    public String etiqueta() {
        return etiqueta;
    }
}
