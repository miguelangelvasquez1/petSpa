package co.petspa.compartido.dominio;

/**
 * Tamaño de la mascota por peso: determina la duración y el precio del servicio (REQ-2).
 * MINI &lt; 5 kg, PEQUENO 5-10 kg, MEDIANO 11-25 kg, GRANDE 26-40 kg y GIGANTE &gt; 40 kg (V11).
 */
public enum Tamano {
    MINI("mini"), PEQUENO("pequeño"), MEDIANO("mediano"), GRANDE("grande"), GIGANTE("gigante");

    private final String texto;

    Tamano(String texto) {
        this.texto = texto;
    }

    public String texto() {
        return texto;
    }
}
