package co.petspa.notificaciones.dominio;

/** Datos que puede llevar una plantilla. Cada tipo de plantilla permite algunos, en un orden fijo ({{1}}, {{2}}…). */
public enum Variable {
    MASCOTA("Nombre de la mascota"),
    SERVICIO("Servicios de la cita"),
    SEDE("Sede"),
    FECHA("Fecha de la cita"),
    HORA("Hora de llegada"),
    HORA_RECOGIDA("Hora estimada de recogida"),
    TOLERANCIA_MIN("Tolerancia de llegada (minutos)"),
    PLAZO_RECOGIDA_MIN("Plazo de recogida (minutos)"),
    CODIGO("Código de la cita"),
    HORA_LIBERADA("Hora del espacio que se liberó"),
    RETRASO_MIN("Minutos de retraso");

    private final String descripcion;

    Variable(String descripcion) {
        this.descripcion = descripcion;
    }

    public String descripcion() {
        return descripcion;
    }
}
