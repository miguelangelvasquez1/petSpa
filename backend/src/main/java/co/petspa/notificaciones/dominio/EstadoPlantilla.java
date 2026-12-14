package co.petspa.notificaciones.dominio;

/** Estado de la plantilla en Meta (REQ-27). Con Cloud API solo se envían las VIGENTE. */
public enum EstadoPlantilla {
    BORRADOR, EN_REVISION, VIGENTE, RECHAZADA
}
