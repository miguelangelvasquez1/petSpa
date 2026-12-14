package co.petspa.configuracion.dominio;

/** Parámetros del negocio que lee el código. Su valor vive en la tabla {@code parametro} (NULL = pendiente). */
public enum ClaveParametro {
    ZONA_HORARIA("Zona horaria"),
    ANTICIPACION_MINIMA_MIN("Anticipación mínima para reservar en línea"),
    DIAS_VISIBLES("Días visibles al agendar"),
    TOLERANCIA_LLEGADA_MIN("Tolerancia de llegada"),
    PLAZO_RECOGIDA_MIN("Plazo de recogida"),
    ANTICIPACION_CANCELAR_H("Anticipación para cancelar o reprogramar"),
    ANTICIPACION_RECORDATORIO_H("Anticipación del recordatorio"),
    CARNET_BLOQUEA_AGENDA("El carnet vencido bloquea la agenda");

    private final String etiqueta;

    ClaveParametro(String etiqueta) {
        this.etiqueta = etiqueta;
    }

    public String etiqueta() {
        return etiqueta;
    }
}
